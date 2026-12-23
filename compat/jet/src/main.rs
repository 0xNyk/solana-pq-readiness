// Jet's RPC methods decode submitted transactions with this function. Cargo.lock starts from the one in its repository.
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};

fn main() {
    let wires: Vec<Value> = serde_json::from_str(include_str!("../../wires.json")).unwrap();
    for item in wires {
        let text = item["wire"].as_str().unwrap();
        let (result, error) = match yellowstone_jet::solana::decode_and_deserialize::<solana_transaction::versioned::VersionedTransaction>(text.to_string(), solana_transaction_status_client_types::TransactionBinaryEncoding::Base64).map(|(_, tx)| tx).map_err(|e| e.message().to_string()) {
            Err(e) => ("cannot read", e),
            Ok(tx) => match wincode::serialize(&tx) {
                Err(e) => ("read only", e.to_string()),
                Ok(out) if out == STANDARD.decode(text).unwrap() => ("ok", String::new()),
                Ok(_) => ("different bytes", String::new()),
            },
        };
        println!("{}", json!({"project": "rpcpool/yellowstone-jet", "sdk": "yellowstone-jet", "version": "4773928c", "transaction": item["transaction"], "result": result, "error": error}));
    }
}
