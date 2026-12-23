// Reads each saved transaction with the Solana module of Trust Wallet Core.
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};
use tw_solana::transaction::versioned::VersionedTransaction;

const SDK: &str = "Trust Wallet Core";
const VERSION: &str = "4.11.2";

fn main() {
    let wires: Vec<Value> = serde_json::from_str(include_str!("../../wires.json")).unwrap();
    for item in wires {
        let wire = STANDARD.decode(item["wire"].as_str().unwrap()).unwrap();
        let (result, error) = match bincode::deserialize::<VersionedTransaction>(&wire) {
            Err(e) => ("cannot read", e.to_string()),
            Ok(tx) if bincode::serialize(&tx).unwrap() == wire => ("ok", String::new()),
            Ok(_) => ("different bytes", String::new()),
        };
        println!("{}", json!({"sdk": SDK, "version": VERSION, "transaction": item["transaction"], "result": result, "error": error}));
    }
    let invalid: Value = serde_json::from_str(include_str!("../../invalid.json")).unwrap();
    for item in invalid["vectors"].as_array().unwrap() {
        let wire = STANDARD.decode(item["wire"].as_str().unwrap()).unwrap();
        let (refused_by, error) = match bincode::deserialize::<VersionedTransaction>(&wire) {
            Err(e) => ("read", e.to_string()),
            Ok(tx) if !tx.message.has_valid_indexes() => ("check", "invalid indexes".into()),
            Ok(tx) if bincode::serialize(&tx).unwrap() == wire => ("nothing", String::new()),
            Ok(_) => ("changed", String::new()),
        };
        println!("{}", json!({"sdk": SDK, "version": VERSION, "format": item["format"], "vector": item["name"], "refused_by": refused_by, "error": error}));
    }
}
