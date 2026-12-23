// Carbon's Jetstreamer data source decodes archived transactions with this call.
use base64::{engine::general_purpose::STANDARD, Engine};
use solana_transaction::versioned::VersionedTransaction;

fn main() {
    let wires: serde_json::Value = serde_json::from_str(include_str!("../../wires.json")).unwrap();
    for w in wires.as_array().unwrap() {
        let bytes = STANDARD.decode(w["wire"].as_str().unwrap()).unwrap();
        let (result, error) = match wincode::deserialize::<VersionedTransaction>(&bytes) {
            Ok(tx) if wincode::serialize(&tx).unwrap() == bytes => ("ok", String::new()),
            Ok(_) => ("different bytes", String::new()),
            Err(e) => ("cannot read", e.to_string()),
        };
        println!("{}", serde_json::json!({"project": "sevenlabs-hq/carbon", "sdk": "solana-transaction (wincode)", "version": "5.1.0",
            "transaction": w["transaction"], "result": result, "error": error}));
    }
}
