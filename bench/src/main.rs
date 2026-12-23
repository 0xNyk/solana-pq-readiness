//! Times signature checks and shredding with Agave's own code. Prints one JSON document.
//!
//! check: one signature check on one thread, by scheme and library.
//! verify: whole packets through the function that Agave's signature stage calls, on worker threads arranged like its own.
//! shred: one block of data through Agave's shredder on one thread.
//!
//! Arguments: the thread counts to use for verify.
use {
    agave_transaction_view::transaction_view::SanitizedTransactionView,
    aws_lc_rs::signature::{KeyPair as _, ParsedPublicKey, PqdsaKeyPair, PqdsaVerifier, ML_DSA_44, ML_DSA_44_SIGNING},
    fn_dsa::{
        sign_key_size, signature_size, vrfy_key_size, KeyPairGenerator, KeyPairGeneratorStandard,
        SigningKey, SigningKeyStandard, VerifyingKey, VerifyingKeyStandard, DOMAIN_NONE, FN_DSA_LOGN_512,
        HASH_ID_RAW,
    },
    pqcrypto_falcon::falconpadded512 as falcon,
    pqcrypto_traits::sign::{DetachedSignature as _, PublicKey as _},
    rayon::prelude::*,
    serde_json::{json, Value},
    solana_hash::Hash,
    solana_keypair::Keypair,
    solana_ledger::shred::{ProcessShredsStats, Shredder},
    solana_message::{v1, VersionedMessage},
    solana_ml_dsa_keypair::MlDsa44Keypair,
    solana_perf::{
        packet::{BytesPacket, Meta, PacketBatch},
        sigverify,
    },
    solana_pubkey::Pubkey,
    solana_signer::Signer,
    solana_system_interface::instruction::transfer,
    solana_transaction::versioned::VersionedTransaction,
    solana_typed_signature::{TypedSignature, TypedSignatures, TypedSigner},
    std::{hint::black_box, sync::Barrier, time::Instant},
};

// The allocator that Agave's validator uses.
#[global_allocator]
static GLOBAL: jemallocator::Jemalloc = jemallocator::Jemalloc;

const CONTEXT: [u8; 32] = [7; 32];
const KEYS: usize = 1024; // distinct keys, so caches do not hold one key
const MAX_TRANSACTION: usize = 8192; // Edgenet's limit. Agave reads it from the current bank
const BATCH: usize = 2 * 32 * 963; // our choice: two full sets of 32 data shreds. Agave's batches vary in size

fn quantiles(mut v: Vec<f64>) -> Value {
    v.sort_by(f64::total_cmp);
    let at = |q: f64| v[((v.len() - 1) as f64 * q).round() as usize];
    json!({ "p10": at(0.1), "p50": at(0.5), "p90": at(0.9), "samples": v.len() })
}

fn message(payer: &Pubkey, i: usize) -> v1::Message {
    let hash = Hash::new_from_array([(i % 251) as u8; 32]);
    v1::Message::try_compile_with_config(payer, &[transfer(payer, &Pubkey::new_unique(), i as u64 + 1)], hash, v1::TransactionConfig::empty()).unwrap()
}

/// Real transactions, each from its own key: V1 with Ed25519 and V2 with ML-DSA-44.
fn wires() -> [(&'static str, Vec<Vec<u8>>); 2] {
    let ed = (0..KEYS).map(|i| {
        let key = Keypair::new();
        let tx = VersionedTransaction::try_new(VersionedMessage::V1(message(&key.pubkey(), i)), &[&key]).unwrap();
        wincode::serialize(&tx).unwrap()
    });
    let ml = (0..KEYS).into_par_iter().map(|i| {
        let key = MlDsa44Keypair::new();
        let tx = VersionedTransaction::try_new_typed(VersionedMessage::V2(message(&key.address(), i)), &[&key]).unwrap();
        wincode::serialize(&tx).unwrap()
    });
    [("Ed25519", ed.collect()), ("ML-DSA-44", ml.collect())]
}

/// Nanoseconds for one check, sampled one call at a time after a warm-up pass.
fn time(rounds: usize, items: usize, check: impl Fn(usize) -> bool) -> Value {
    for i in 0..items { assert!(check(i)); }
    let mut samples = Vec::with_capacity(rounds * items);
    for _ in 0..rounds {
        for i in 0..items {
            let start = Instant::now();
            let ok = black_box(check(black_box(i)));
            samples.push(start.elapsed().as_nanos() as f64);
            assert!(ok);
        }
    }
    quantiles(samples)
}

type FnDsa = (Vec<u8>, Vec<u8>, Vec<u8>);

fn fn_dsa_items(msg: &(dyn Fn(usize) -> Vec<u8> + Sync)) -> Vec<FnDsa> {
    (0..KEYS).into_par_iter().map(|i| {
        let mut rng = rand_core();
        let (mut sk, mut vk) = (vec![0; sign_key_size(FN_DSA_LOGN_512)], vec![0; vrfy_key_size(FN_DSA_LOGN_512)]);
        KeyPairGeneratorStandard::default().keygen(FN_DSA_LOGN_512, &mut rng, &mut sk, &mut vk);
        let msg = msg(i);
        let mut sig = vec![0; signature_size(FN_DSA_LOGN_512)];
        SigningKeyStandard::decode(&sk).unwrap().sign(&mut rng, &DOMAIN_NONE, &HASH_ID_RAW, &msg, &mut sig);
        (vk, sig, msg)
    }).collect()
}

fn rand_core() -> impl fn_dsa::CryptoRng + fn_dsa::RngCore { fn_dsa_rng::Os }

fn fn_dsa_ok((vk, sig, msg): &FnDsa) -> bool {
    VerifyingKeyStandard::decode(vk).is_some_and(|k| k.verify(sig, &DOMAIN_NONE, &HASH_ID_RAW, msg))
}

mod fn_dsa_rng {
    //! The operating system's random numbers, through the generator that the key library uses.
    pub struct Os;
    impl fn_dsa::RngCore for Os {
        fn next_u32(&mut self) -> u32 { let mut b = [0; 4]; self.fill_bytes(&mut b); u32::from_le_bytes(b) }
        fn next_u64(&mut self) -> u64 { let mut b = [0; 8]; self.fill_bytes(&mut b); u64::from_le_bytes(b) }
        fn fill_bytes(&mut self, out: &mut [u8]) { aws_lc_rs::rand::fill(out).unwrap() }
        fn try_fill_bytes(&mut self, out: &mut [u8]) -> Result<(), fn_dsa::RngError> { self.fill_bytes(out); Ok(()) }
    }
    impl fn_dsa::CryptoRng for Os {}
}

fn check() -> Value {
    // The signed part of a real one-instruction transfer. Every scheme signs the same messages.
    let messages: Vec<_> = (0..KEYS).map(|i| VersionedMessage::V2(message(&Pubkey::new_unique(), i)).serialize()).collect();
    let bytes = messages[0].len();
    assert!(messages.iter().all(|m| m.len() == bytes));
    let msg = |i: usize| messages[i].clone();
    let ed: Vec<_> = (0..KEYS).map(|i| { let k = Keypair::new(); (k.pubkey(), k.sign_message(&msg(i)), msg(i)) }).collect();
    let ml: Vec<_> = (0..KEYS).into_par_iter().map(|i| {
        let k = MlDsa44Keypair::new();
        let mut s = TypedSignatures::new();
        k.try_sign_typed(&msg(i), &mut s).unwrap();
        (k.address(), s, msg(i))
    }).collect();
    let aws: Vec<_> = (0..KEYS).map(|i| {
        let k = PqdsaKeyPair::generate(&ML_DSA_44_SIGNING).unwrap();
        let mut sig = vec![0; ML_DSA_44_SIGNING.signature_len()];
        // Agave passes the 32-byte address as context. Any 32 bytes cost the same.
        k.sign_with_context(&msg(i), &CONTEXT, &mut sig).unwrap();
        (k.public_key().as_ref().to_vec(), sig, msg(i))
    }).collect();
    let draft = fn_dsa_items(&msg);
    let round3: Vec<_> = (0..KEYS).into_par_iter().map(|i| {
        let (public, secret) = falcon::keypair();
        let sig = falcon::detached_sign(&msg(i), &secret);
        (public.as_bytes().to_vec(), sig.as_bytes().to_vec(), msg(i))
    }).collect();
    let round3_ok = |(public, sig, msg): &(Vec<u8>, Vec<u8>, Vec<u8>)| {
        let (Ok(public), Ok(sig)) = (falcon::PublicKey::from_bytes(public), falcon::DetachedSignature::from_bytes(sig)) else { return false };
        falcon::verify_detached_signature(&sig, msg, &public).is_ok()
    };
    let address_ok = |i: usize| ml[i].1.iter().next().unwrap().derived_address() == Some(ml[i].0);
    // A changed message must fail everywhere, or the timing means nothing.
    assert!(!ed[0].1.verify(ed[0].0.as_ref(), b"x"));
    assert!(!ml[0].1.iter().next().unwrap().verify(&ml[0].0, b"x"));
    assert!(!aws_lc_verify(&aws[0].0, b"x", &CONTEXT, &aws[0].1));
    assert!(!fn_dsa_ok(&(draft[0].0.clone(), draft[0].1.clone(), b"x".to_vec())));
    assert!(!round3_ok(&(round3[0].0.clone(), round3[0].1.clone(), b"x".to_vec())));
    json!({ "message_bytes": bytes, "rows": [
        { "scheme": "Ed25519", "library": "solana-signature 3.6.0", "in_agave": true, "includes": "signature check", "ns": time(20, KEYS, |i| ed[i].1.verify(ed[i].0.as_ref(), &ed[i].2)) },
        { "scheme": "ML-DSA-44", "library": "ml-dsa 0.1.3", "in_agave": true, "includes": "address check, key decoding and signature check", "ns": time(20, KEYS, |i| ml[i].1.iter().next().unwrap().verify(&ml[i].0, &ml[i].2)) },
        { "scheme": "ML-DSA-44", "library": "solana-typed-signature 0.1", "in_agave": true, "includes": "address check only", "ns": time(20, KEYS, address_ok) },
        { "scheme": "ML-DSA-44", "library": "aws-lc-rs 1.20.0", "in_agave": false, "includes": "key decoding and signature check", "ns": time(20, KEYS, |i| aws_lc_verify(&aws[i].0, &aws[i].2, &CONTEXT, &aws[i].1)) },
        { "scheme": "Falcon-512", "library": "pqcrypto-falcon 0.4.1", "in_agave": false, "includes": "key decoding and signature check", "ns": time(20, KEYS, |i| round3_ok(&round3[i])) },
        { "scheme": "FN-DSA-512 (draft)", "library": "fn-dsa 0.4.0", "in_agave": false, "includes": "key decoding and signature check", "ns": time(20, KEYS, |i| fn_dsa_ok(&draft[i])) },
    ] })
}

fn packet(wire: Vec<u8>) -> BytesPacket {
    let mut meta = Meta::default();
    meta.size = wire.len();
    BytesPacket::new(wire.into(), meta)
}

/// Our copy of the check that `ed25519_verify_serial` makes on each packet (verify_packet in perf/src/sigverify.rs), with
/// the signature check passed in. It keeps Agave's parser, size limit and signer rules.
fn copy_of_verify(batch: &mut PacketBatch, check: impl Fn(&TypedSignature, &Pubkey, &[u8]) -> bool) {
    let valid = |data: &[u8]| {
        let Ok(view) = SanitizedTransactionView::try_new_sanitized(data) else { return false };
        if data.len() > MAX_TRANSACTION { return false; }
        let Some(signers) = view.static_account_keys().get(..usize::from(view.num_required_signatures())) else { return false };
        let signatures = view.signatures();
        !signers.is_empty() && signatures.len() == signers.len()
            && signatures.zip(signers).all(|(signature, signer)| check(&signature, signer, view.message_data()))
    };
    for packet in batch.iter_mut() {
        if !packet.meta().discard() && !packet.data(..).is_some_and(valid) { packet.meta_mut().set_discard(true); }
    }
}

fn aws_lc_verify(public: &[u8], message: &[u8], context: &[u8], signature: &[u8]) -> bool {
    ParsedPublicKey::new(&ML_DSA_44, public).ok().and_then(|key| PqdsaVerifier::new(&key).ok())
        .is_some_and(|key| key.verify_with_context(message, context, signature).is_ok())
}

/// TypedSignature::verify for ML-DSA-44 with aws-lc-rs in place of ml-dsa: the same address check, then the same signature
/// check with the address as context.
fn aws_lc_check(signature: &TypedSignature, signer: &Pubkey, message: &[u8]) -> bool {
    if signature.is_ed25519() { return signature.verify(signer, message); }
    signature.derived_address().as_ref() == Some(signer)
        && aws_lc_verify(signature.public_key(), message, signer.as_ref(), signature.signature())
}

type Check = fn(&mut PacketBatch);
const AGAVE: Check = |batch| sigverify::ed25519_verify_serial(batch, |_| MAX_TRANSACTION);
const COPY: Check = |batch| copy_of_verify(batch, |signature, signer, message| signature.verify(signer, message));
const COPY_AWS_LC: Check = |batch| copy_of_verify(batch, aws_lc_check);

/// Every path must accept and reject the same transactions: valid ones, ones with a flipped bit anywhere and shortened ones.
fn agree(wires: &[Vec<u8>]) -> usize {
    let mut cases = 0;
    let mut same = |wire: Vec<u8>, valid: Option<bool>| {
        let results = [AGAVE, COPY, COPY_AWS_LC].map(|check| {
            let mut batch = PacketBatch::Single(packet(wire.clone()));
            check(&mut batch);
            sigverify::count_valid_packets([&batch]) == 1
        });
        assert!(results.iter().all(|r| *r == results[0]) && valid.is_none_or(|v| v == results[0]), "{results:?}");
        cases += 1;
    };
    for wire in wires { same(wire.clone(), Some(true)); }
    // Every bit of one transaction, then one bit in each of the others.
    for bit in 0..wires[0].len() * 8 { let mut w = wires[0].clone(); w[bit / 8] ^= 1 << (bit % 8); same(w, Some(false)); }
    for (i, wire) in wires.iter().enumerate() { let mut w = wire.clone(); let at = i * 7919 % w.len(); w[at] ^= 1 << (i % 8); same(w, Some(false)); }
    for len in 0..wires[0].len() { same(wires[0][..len].to_vec(), Some(false)); }
    cases
}

/// Checks every batch the way Agave's signature stage does: plain threads that each take the next batch from one channel.
/// Returns the seconds from the first thread's start to the last one's end, and the checked batches.
fn drain(threads: usize, batches: Vec<PacketBatch>, check: Check) -> (f64, Vec<PacketBatch>) {
    let (sender, receiver) = crossbeam_channel::unbounded();
    batches.into_iter().for_each(|b| sender.send(b).unwrap());
    drop(sender);
    let ready = Barrier::new(threads);
    let workers: Vec<_> = std::thread::scope(|scope| {
        let handles: Vec<_> = (0..threads).map(|_| scope.spawn(|| {
            let mut checked = vec![];
            ready.wait();
            let start = Instant::now();
            while let Ok(mut batch) = receiver.recv() {
                check(&mut batch);
                checked.push(batch);
            }
            (start, Instant::now(), checked)
        })).collect();
        handles.into_iter().map(|h| h.join().unwrap()).collect()
    });
    let start = workers.iter().map(|w| w.0).min().unwrap();
    let end = workers.iter().map(|w| w.1).max().unwrap();
    ((end - start).as_secs_f64(), workers.into_iter().flat_map(|w| w.2).collect())
}

fn verify(threads: &[usize]) -> Value {
    let mut out = vec![];
    let [(ed, ed_wires), (ml, ml_wires)] = wires();
    let compared = [agree(&ed_wires), agree(&ml_wires)];
    for (scheme, path, check, wires) in [
        (ed, "Agave", AGAVE, &ed_wires),
        (ml, "Agave", AGAVE, &ml_wires),
        (ml, "our copy, same library", COPY, &ml_wires),
        (ml, "our copy, aws-lc-rs", COPY_AWS_LC, &ml_wires),
    ] {
        let bytes = wires.iter().map(Vec::len).sum::<usize>() / wires.len();
        for &n in threads {
            let count = KEYS * if scheme == "Ed25519" { 4 } else { 2 } * n;
            let mut batches: Vec<PacketBatch> = (0..count).map(|i| PacketBatch::Single(packet(wires[i % KEYS].clone()))).collect();
            let mut rates = vec![];
            for round in 0..15 {
                let seconds;
                (seconds, batches) = drain(n, batches, check);
                assert_eq!(sigverify::count_valid_packets(&batches), count);
                if round > 2 { rates.push(count as f64 / seconds); }
            }
            out.push(json!({ "scheme": scheme, "path": path, "transaction_bytes": bytes, "threads": n, "transactions": count, "per_second": quantiles(rates) }));
        }
        // One damaged byte in the signed message must cost the packet its place.
        let mut bad = wires[0].clone();
        bad[100] ^= 1;
        let (_, batch) = drain(1, vec![PacketBatch::Single(packet(bad))], check);
        assert_eq!(sigverify::count_valid_packets(&batch), 0);
    }
    json!({ "transactions_compared": { ed: compared[0], ml: compared[1] }, "rows": out })
}

fn shred() -> Value {
    let (key, shredder) = (Keypair::new(), Shredder::new(1, 0, 0, 0).unwrap());
    let mut data = vec![0u8; 10 << 20];
    aws_lc_rs::rand::fill(&mut data).unwrap();
    json!([1usize, 5, 10].map(|mib| {
        let (mut times, mut counts, mut wire) = (vec![], (0, 0), 0);
        for round in 0..25 {
            let (mut root, mut next, mut coded, mut sent) = (Hash::default(), 0u32, 0u32, 0usize);
            let chunks: Vec<_> = data[..mib << 20].chunks(BATCH).collect();
            let start = Instant::now();
            for (i, chunk) in chunks.iter().enumerate() {
                let shreds = shredder.make_shreds_from_data_slice(&key, chunk, i + 1 == chunks.len(), root, next, coded, &mut ProcessShredsStats::default()).unwrap();
                next += shreds.iter().filter(|s| s.is_data()).count() as u32;
                coded += shreds.iter().filter(|s| s.is_code()).count() as u32;
                sent += shreds.iter().map(|s| s.payload().len()).sum::<usize>();
                root = shreds.last().unwrap().merkle_root().unwrap();
            }
            if round > 4 { times.push(start.elapsed().as_secs_f64() * 1e3); }
            (counts, wire) = ((next, coded), sent);
        }
        json!({ "mib": mib, "data_shreds": counts.0, "coding_shreds": counts.1, "shred_bytes": wire, "ms": quantiles(times) })
    }))
}

fn main() {
    let threads: Vec<usize> = std::env::args().skip(1).map(|n| n.parse().unwrap()).collect();
    assert!(!threads.is_empty(), "name at least one thread count");
    println!("{}", serde_json::to_string_pretty(&json!({ "check": check(), "verify": verify(&threads), "shred": shred() })).unwrap());
}
