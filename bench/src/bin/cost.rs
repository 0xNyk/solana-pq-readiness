//! Times what a transaction costs a validator to accept or reject, on one thread. Prints one JSON document.
//!
//! `cost profile` instead runs ml-dsa's check for ten seconds, for a profiler to watch.
use {
    aws_lc_rs::signature::{ParsedPublicKey, PqdsaVerifier, ML_DSA_44},
    ml_dsa::{EncodedVerifyingKey, MlDsa44, Signature, VerifyingKey},
    serde_json::{json, Value},
    solana_hash::Hash,
    solana_message::{v1, VersionedMessage},
    solana_ml_dsa_keypair::MlDsa44Keypair,
    solana_perf::{packet::PacketBatch, sigverify},
    solana_pubkey::Pubkey,
    solana_system_interface::instruction::transfer,
    solana_transaction::versioned::VersionedTransaction,
    std::{hint::black_box, time::{Duration, Instant}},
    validator_bench::*,
};

// Where the parts of our one-signature V2 transfer start. The signature part is scheme, bump, public key, then signature.
const MESSAGE: usize = 156;
const PUBLIC: usize = MESSAGE + 2;
const SIGNATURE: usize = PUBLIC + 1312;
const Z: usize = SIGNATURE + 32;

fn spoil(wires: &[Vec<u8>], change: impl Fn(&mut Vec<u8>)) -> Vec<Vec<u8>> {
    wires.iter().map(|w| { let mut w = w.clone(); change(&mut w); w }).collect()
}

fn time(wires: &[Vec<u8>], check: Check, valid: bool) -> Value {
    let mut batches: Vec<_> = wires.iter().map(|w| PacketBatch::Single(packet(w.clone()))).collect();
    let mut samples = vec![];
    for round in 0..21 {
        for batch in &mut batches {
            batch.iter_mut().for_each(|p| p.meta_mut().set_discard(false));
            let start = Instant::now();
            check(black_box(batch));
            let ns = start.elapsed().as_nanos() as f64;
            assert_eq!(sigverify::count_valid_packets([&*batch]) == 1, valid);
            if round > 0 { samples.push(ns); }
        }
    }
    quantiles(samples)
}

fn two_signers() -> Vec<Vec<u8>> {
    (0..KEYS).map(|i| {
        let (a, b) = (MlDsa44Keypair::new(), MlDsa44Keypair::new());
        let to = Pubkey::new_unique();
        let message = v1::Message::try_compile_with_config(&a.address(), &[transfer(&a.address(), &to, 1), transfer(&b.address(), &to, 1)],
            Hash::new_from_array([(i % 251) as u8; 32]), v1::TransactionConfig::empty()).unwrap();
        wincode::serialize(&VersionedTransaction::try_new_typed(VersionedMessage::V2(message), &[&a, &b]).unwrap()).unwrap()
    }).collect()
}

fn main() {
    let [(_, ed), (_, ml)] = wires();
    // The parts of each ML-DSA-44 transaction: signed bytes, address, public key and signature.
    let parts: Vec<_> = ml.iter().map(|w| {
        let view = agave_transaction_view::transaction_view::SanitizedTransactionView::try_new_sanitized(w.as_slice()).unwrap();
        let s = view.signatures().next().unwrap();
        assert!(s.public_key() == &w[PUBLIC..SIGNATURE] && s.signature() == &w[SIGNATURE..] && view.message_data() == &w[..MESSAGE]);
        (w[..MESSAGE].to_vec(), view.static_account_keys()[0], s.public_key().to_vec(), s.signature().to_vec())
    }).collect();
    if std::env::args().nth(1).is_some() {
        let end = Instant::now() + Duration::from_secs(10);
        while Instant::now() < end { for (m, a, p, s) in &parts { assert!(ml_dsa_verify(p, m, a.as_ref(), s)); } }
        return;
    }
    let two = two_signers();
    assert!(two[0].len() <= MAX_TRANSACTION);
    let mut rows = vec![];
    let mut row = |scheme: &str, path: &str, case: &str, wires: &[Vec<u8>], check: Check, valid: bool| {
        rows.push(json!({ "scheme": scheme, "path": path, "case": case, "accepted": valid, "transaction_bytes": wires[0].len(), "ns": time(wires, check, valid) }));
    };
    row("Ed25519", "Agave", "valid", &ed, AGAVE, true);
    row("Ed25519", "Agave", "wrong message", &spoil(&ed, |w| w[100] ^= 1), AGAVE, false);
    row("Ed25519", "Agave", "signature number too large", &spoil(&ed, |w| *w.last_mut().unwrap() = 255), AGAVE, false);
    for (path, check) in [("Agave", AGAVE), ("our copy, aws-lc-rs", COPY_AWS_LC), ("our copy, solana-ml-dsa", COPY_ANZA), ("our copy, libcrux-ml-dsa", COPY_LIBCRUX)] {
        let s = "ML-DSA-44";
        row(s, path, "valid", &ml, check, true);
        row(s, path, "wrong message", &spoil(&ml, |w| w[100] ^= 1), check, false);
        row(s, path, "wrong hash", &spoil(&ml, |w| w[SIGNATURE] ^= 1), check, false);
        row(s, path, "signature number too large", &spoil(&ml, |w| w[Z..Z + 3].fill(0)), check, false);
        row(s, path, "badly encoded hint", &spoil(&ml, |w| *w.last_mut().unwrap() = 255), check, false);
        row(s, path, "public key of another address", &spoil(&ml, |w| w[PUBLIC] ^= 1), check, false);
        row(s, path, "two signers, valid", &two, check, true);
        row(s, path, "two signers, second hash wrong", &spoil(&two, |w| { let at = w.len() - 2420; w[at] ^= 1 }), check, false);
    }
    // The same sender again: decode the public key once and keep it.
    let kept = |f: &dyn Fn(usize) -> bool| {
        let mut samples = vec![];
        for round in 0..21 { for i in 0..KEYS {
            let start = Instant::now();
            let ok = black_box(f(black_box(i)));
            if round > 0 { samples.push(start.elapsed().as_nanos() as f64); }
            assert!(ok);
        } }
        quantiles(samples)
    };
    let rust: Vec<_> = parts.iter().map(|p| VerifyingKey::<MlDsa44>::decode(&EncodedVerifyingKey::<MlDsa44>::try_from(&p.2[..]).unwrap())).collect();
    let aws: Vec<_> = parts.iter().map(|p| PqdsaVerifier::new(&ParsedPublicKey::new(&ML_DSA_44, &p.2).unwrap()).unwrap()).collect();
    let anza: Vec<_> = parts.iter().map(|p| solana_ml_dsa::VerifyingKey::<solana_ml_dsa::MlDsa44>::from_bytes(p.2[..].try_into().unwrap())).collect();
    let keys = json!([
        { "library": "ml-dsa 0.1.3", "key": "decoded every time", "ns": kept(&|i| { let (m, a, p, s) = &parts[i]; ml_dsa_verify(p, m, a.as_ref(), s) }) },
        { "library": "ml-dsa 0.1.3", "key": "kept", "ns": kept(&|i| { let (m, a, _, s) = &parts[i]; rust[i].verify_with_context(m, a.as_ref(), &Signature::<MlDsa44>::try_from(&s[..]).unwrap()) }) },
        { "library": "aws-lc-rs 1.20.0", "key": "decoded every time", "ns": kept(&|i| { let (m, a, p, s) = &parts[i]; aws_lc_verify(p, m, a.as_ref(), s) }) },
        { "library": "aws-lc-rs 1.20.0", "key": "kept", "ns": kept(&|i| { let (m, a, _, s) = &parts[i]; aws[i].verify_with_context(m, a.as_ref(), s).is_ok() }) },
        { "library": "solana-ml-dsa f2f4532", "key": "decoded every time", "ns": kept(&|i| { let (m, a, p, s) = &parts[i]; anza_verify(p, m, a.as_ref(), s) }) },
        { "library": "solana-ml-dsa f2f4532", "key": "kept", "ns": kept(&|i| { let (m, a, _, s) = &parts[i]; anza[i].verify(m, a.as_ref(), s[..].try_into().unwrap()).is_ok() }) },
        { "library": "libcrux-ml-dsa 0.0.13", "key": "decoded every time", "ns": kept(&|i| { let (m, a, p, s) = &parts[i]; libcrux_verify(p, m, a.as_ref(), s) }) },
    ]);
    println!("{}", serde_json::to_string_pretty(&json!({ "transactions": rows, "keys": keys })).unwrap());
}
