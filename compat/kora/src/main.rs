// Kora decodes every transaction it is asked to pay for with this function. Cargo.lock starts from the one published with kora-lib.
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};

fn main() {
    let wires: Vec<Value> = serde_json::from_str(include_str!("../../wires.json")).unwrap();
    for item in wires {
        let text = item["wire"].as_str().unwrap();
        let (result, error) = match kora_lib::transaction::TransactionUtil::decode_b64_transaction(text).map_err(|e| e.to_string()) {
            Err(e) => ("cannot read", e),
            Ok(tx) => match wincode::serialize(&tx) {
                Err(e) => ("read only", e.to_string()),
                Ok(out) if out == STANDARD.decode(text).unwrap() => ("ok", String::new()),
                Ok(_) => ("different bytes", String::new()),
            },
        };
        println!("{}", json!({"project": "solana-foundation/kora", "sdk": "kora-lib", "version": "3.1.0", "transaction": item["transaction"], "result": result, "error": error}));
    }
}
