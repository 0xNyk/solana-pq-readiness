// Surfpool's RPC methods decode submitted transactions with this function. Cargo.lock starts from the one in its repository.
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};

fn main() {
    let wires: Vec<Value> = serde_json::from_str(include_str!("../../wires.json")).unwrap();
    for item in wires {
        let text = item["wire"].as_str().unwrap();
        let (result, error) = match surfpool_core::rpc::utils::decode_and_deserialize::<solana_transaction::versioned::VersionedTransaction>(text.to_string(), solana_transaction_status::TransactionBinaryEncoding::Base64).map(|(_, tx)| tx).map_err(|e| e.message) {
            Err(e) => ("cannot read", e),
            Ok(tx) => match wincode::serialize(&tx) {
                Err(e) => ("read only", e.to_string()),
                Ok(out) if out == STANDARD.decode(text).unwrap() => ("ok", String::new()),
                Ok(_) => ("different bytes", String::new()),
            },
        };
        println!("{}", json!({"project": "solana-foundation/surfpool", "sdk": "surfpool-core", "version": "1.12.0", "transaction": item["transaction"], "result": result, "error": error}));
    }
}
