//! The parts that every program here shares: Agave's check, our copy of it, and the transactions they check.
use {
    agave_transaction_view::transaction_view::SanitizedTransactionView,
    aws_lc_rs::signature::{ParsedPublicKey, PqdsaVerifier, ML_DSA_44},
    rayon::prelude::*,
    serde_json::{json, Value},
    solana_hash::Hash,
    solana_keypair::Keypair,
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
    solana_typed_signature::TypedSignature,
};

// The allocator that Agave's validator uses.
#[global_allocator]
static GLOBAL: jemallocator::Jemalloc = jemallocator::Jemalloc;

pub const CONTEXT: [u8; 32] = [7; 32];
pub const KEYS: usize = 1024; // distinct keys, so caches do not hold one key
pub const MAX_TRANSACTION: usize = 8192; // Edgenet's limit. Agave reads it from the current bank

pub fn quantiles(mut v: Vec<f64>) -> Value {
    v.sort_by(f64::total_cmp);
    let at = |q: f64| v[((v.len() - 1) as f64 * q).round() as usize];
    json!({ "p10": at(0.1), "p50": at(0.5), "p90": at(0.9), "samples": v.len() })
}

pub fn message(payer: &Pubkey, i: usize) -> v1::Message {
    let hash = Hash::new_from_array([(i % 251) as u8; 32]);
    v1::Message::try_compile_with_config(payer, &[transfer(payer, &Pubkey::new_unique(), i as u64 + 1)], hash, v1::TransactionConfig::empty()).unwrap()
}

/// Real transactions, each from its own key: V1 with Ed25519 and V2 with ML-DSA-44.
pub fn wires() -> [(&'static str, Vec<Vec<u8>>); 2] {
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

pub fn packet(wire: Vec<u8>) -> BytesPacket {
    let mut meta = Meta::default();
    meta.size = wire.len();
    BytesPacket::new(wire.into(), meta)
}

pub fn aws_lc_verify(public: &[u8], message: &[u8], context: &[u8], signature: &[u8]) -> bool {
    ParsedPublicKey::new(&ML_DSA_44, public).ok().and_then(|key| PqdsaVerifier::new(&key).ok())
        .is_some_and(|key| key.verify_with_context(message, context, signature).is_ok())
}

pub fn anza_verify(public: &[u8], message: &[u8], context: &[u8], signature: &[u8]) -> bool {
    let (Ok(public), Ok(signature)) = (public.try_into(), signature.try_into()) else { return false };
    solana_ml_dsa::VerifyingKey::<solana_ml_dsa::MlDsa44>::from_bytes(public).verify(message, context, signature).is_ok()
}

pub fn libcrux_verify(public: &[u8], message: &[u8], context: &[u8], signature: &[u8]) -> bool {
    use libcrux_ml_dsa::ml_dsa_44::{verify, MLDSA44Signature, MLDSA44VerificationKey};
    let (Ok(public), Ok(signature)) = (public.try_into(), signature.try_into()) else { return false };
    verify(&MLDSA44VerificationKey::new(public), message, context, &MLDSA44Signature::new(signature)).is_ok()
}

/// Our copy of the check that `ed25519_verify_serial` makes on each packet (verify_packet in perf/src/sigverify.rs), with
/// the signature check passed in. It keeps Agave's parser, size limit and signer rules.
pub fn copy_of_verify(batch: &mut PacketBatch, check: impl Fn(&TypedSignature, &Pubkey, &[u8]) -> bool) {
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

/// TypedSignature::verify for ML-DSA-44 with another library in place of ml-dsa: the same address check, then the same
/// signature check with the address as context.
fn swapped(batch: &mut PacketBatch, verify: impl Fn(&[u8], &[u8], &[u8], &[u8]) -> bool) {
    copy_of_verify(batch, |signature, signer, message| {
        if signature.is_ed25519() { return signature.verify(signer, message); }
        signature.derived_address().as_ref() == Some(signer)
            && verify(signature.public_key(), message, signer.as_ref(), signature.signature())
    });
}

pub type Check = fn(&mut PacketBatch);
pub const AGAVE: Check = |batch| sigverify::ed25519_verify_serial(batch, |_| MAX_TRANSACTION);
pub const COPY: Check = |batch| copy_of_verify(batch, |signature, signer, message| signature.verify(signer, message));
pub const COPY_AWS_LC: Check = |batch| swapped(batch, aws_lc_verify);
pub const COPY_ANZA: Check = |batch| swapped(batch, anza_verify);
pub const COPY_LIBCRUX: Check = |batch| swapped(batch, libcrux_verify);

/// ML-DSA-44 exactly as TypedSignature::verify calls the ml-dsa library.
pub fn ml_dsa_verify(public: &[u8], message: &[u8], context: &[u8], signature: &[u8]) -> bool {
    use ml_dsa::{EncodedVerifyingKey, MlDsa44, Signature, VerifyingKey};
    let (Ok(public), Ok(signature)) = (EncodedVerifyingKey::<MlDsa44>::try_from(public), Signature::<MlDsa44>::try_from(signature)) else { return false };
    VerifyingKey::<MlDsa44>::decode(&public).verify_with_context(message, context, &signature)
}
