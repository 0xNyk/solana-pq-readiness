// Two projects that parse transactions with their own code. Neither returns the bytes, so there is no round trip.
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};

type Read = fn(&[u8]) -> Result<(), String>;

fn turnkey(wire: &[u8]) -> Result<(), String> {
    solana_parser::parse_transaction(hex::encode(wire), true, None).map(|_| ()).map_err(|e| e.to_string())
}
fn gem(wire: &[u8]) -> Result<(), String> {
    gem_solana::transaction::decode_transaction(&STANDARD.encode(wire)).map(|_| ())
}

fn main() {
    let projects: [(&str, &str, &str, Read); 2] = [
        ("tkhq/solana-parser", "solana_parser", "89e43c85", turnkey),
        ("gemwalletcom/wallet", "gem_solana", "9226882a", gem),
    ];
    let wires: Vec<Value> = serde_json::from_str(include_str!("../../wires.json")).unwrap();
    for (project, sdk, version, read) in projects {
        for item in &wires {
            let wire = STANDARD.decode(item["wire"].as_str().unwrap()).unwrap();
            let (result, error) = match read(&wire) {
                Ok(()) => ("read only", String::new()),
                Err(e) => ("cannot read", e.lines().next().unwrap_or("").to_string()),
            };
            println!("{}", json!({"project": project, "sdk": sdk, "version": version, "transaction": item["transaction"], "result": result, "error": error}));
        }
    }
}
