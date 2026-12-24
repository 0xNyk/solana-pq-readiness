// Keystone signs the message, so its app receives the bytes without signatures.
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};

fn main() {
    let wires: Vec<Value> = serde_json::from_str(include_str!("../../wires.json")).unwrap();
    for item in wires {
        let wire = STANDARD.decode(item["wire"].as_str().unwrap()).unwrap();
        let mut message = match item["format"].as_str().unwrap() {
            "legacy" | "v0" => wire[1 + 64 * wire[0] as usize..].to_vec(),
            "v1" => wire[..wire.len() - 64 * wire[1] as usize].to_vec(),
            // The app refuses the V2 version byte before it could reach the signatures.
            _ => wire.clone(),
        };
        let (result, error) = match app_solana::message::Message::read_exact(&mut message) {
            Ok(_) => ("ok", String::new()),
            Err(e) => ("cannot read", e.to_string()),
        };
        println!("{}", json!({"project": "KeystoneHQ/keystone3-firmware", "sdk": "Keystone Solana app", "version": "fb78f3f6", "transaction": item["transaction"], "result": result, "error": error}));
    }
}
