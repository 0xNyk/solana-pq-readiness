use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};
use solana_instruction::{AccountMeta, Instruction};
use solana_message::{v1, Address, Hash};
use solana_transaction::versioned::VersionedTransaction;

fn main() {
    let wires: Vec<Value> = serde_json::from_str(include_str!("../../wires.json")).unwrap();
    for item in wires {
        let wire = STANDARD.decode(item["wire"].as_str().unwrap()).unwrap();
        let (result, error) = match wincode::deserialize::<VersionedTransaction>(&wire) {
            Err(e) => ("cannot read", e.to_string()),
            Ok(tx) => match wincode::serialize(&tx) {
                Err(e) => ("read only", e.to_string()),
                Ok(out) if out == wire => ("ok", String::new()),
                Ok(_) => ("different bytes", String::new()),
            },
        };
        println!("{}", json!({"sdk": "solana-transaction", "version": "6.0.0", "transaction": item["transaction"], "result": result, "error": error}));
    }
    let invalid: Value = serde_json::from_str(include_str!("../../invalid.json")).unwrap();
    for item in invalid["vectors"].as_array().unwrap() {
        let wire = STANDARD.decode(item["wire"].as_str().unwrap()).unwrap();
        let (refused_by, error) = match wincode::deserialize_exact::<VersionedTransaction>(&wire) {
            Err(e) => ("read", e.to_string()),
            Ok(tx) => match (tx.sanitize(), wincode::serialize(&tx)) {
                (Err(e), _) => ("check", e.to_string()),
                (_, Err(e)) => ("write", e.to_string()),
                (_, Ok(out)) => (if out == wire { "nothing" } else { "changed" }, String::new()),
            },
        };
        println!("{}", json!({"sdk": "solana-transaction", "version": "6.0.0", "format": item["format"], "vector": item["name"], "refused_by": refused_by, "error": error}));
    }
    let mut outcome = serde_json::Map::new();
    for total in [64u8, 65] {
        let accounts = (1..total - 1).map(|i| AccountMeta::new_readonly(Address::from([i + 1; 32]), false)).collect();
        let call = Instruction { program_id: Address::default(), accounts, data: vec![] };
        let config = v1::TransactionConfig { compute_unit_limit: Some(1), loaded_accounts_data_size_limit: Some(1), ..Default::default() };
        let built = v1::Message::try_compile_with_config(&Address::from([1; 32]), &[call], Hash::default(), config)
            .map_err(|e| e.to_string())
            .and_then(|m| m.validate().map(|_| m.size()).map_err(|e| e.to_string()));
        outcome.insert(total.to_string(), match built {
            Ok(_) => json!("built"),
            Err(e) => json!(format!("refused: {e}")),
        });
    }
    println!("{}", json!({"sdk": "solana-transaction", "version": "6.0.0", "format": "v1", "outcome": outcome}));
}
