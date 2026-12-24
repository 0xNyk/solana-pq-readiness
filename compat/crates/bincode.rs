// Read every saved transaction with releases from before wincode, the way their users call them.
use base64::{engine::general_purpose::STANDARD, Engine};
#[cfg(not(feature = "sdk"))]
use solana_transaction::versioned::VersionedTransaction;
#[cfg(feature = "sdk")]
use solana_sdk::transaction::VersionedTransaction;

fn main() {
    let sdk = if cfg!(feature = "sdk") { "solana-sdk" } else { "solana-transaction" };
    let wires: serde_json::Value = serde_json::from_str(include_str!("../wires.json")).unwrap();
    for w in wires.as_array().unwrap() {
        let bytes = STANDARD.decode(w["wire"].as_str().unwrap()).unwrap();
        let (result, error) = match bincode::deserialize::<VersionedTransaction>(&bytes) {
            Ok(tx) if bincode::serialize(&tx).unwrap() == bytes => ("ok", String::new()),
            Ok(_) => ("different bytes", String::new()),
            Err(e) => ("cannot read", e.to_string()),
        };
        println!("{}", serde_json::json!({"carrier": "crates", "sdk": sdk, "version": env!("CARGO_PKG_DESCRIPTION"),
            "transaction": w["transaction"], "result": result, "error": error}));
    }
}
