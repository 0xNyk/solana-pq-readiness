// Jito's ShredStream proxy rebuilds block entries from shreds and decodes them with this call.
use base64::{engine::general_purpose::STANDARD, Engine};
use solana_entry::entry::Entry;

/// One entry that holds a single serialized transaction, in the layout validators send.
fn block(wire: &[u8]) -> Vec<u8> {
    let mut bytes = 1u64.to_le_bytes().to_vec(); // entries
    bytes.extend(1u64.to_le_bytes()); // num_hashes
    bytes.extend([0; 32]); // hash
    bytes.extend(1u64.to_le_bytes()); // transactions
    bytes.extend(wire);
    bytes
}

fn main() {
    let wires: serde_json::Value = serde_json::from_str(include_str!("../../wires.json")).unwrap();
    for w in wires.as_array().unwrap() {
        let bytes = block(&STANDARD.decode(w["wire"].as_str().unwrap()).unwrap());
        let (result, error) = match bincode::deserialize::<Vec<Entry>>(&bytes) {
            Ok(entries) if bincode::serialize(&entries).unwrap() == bytes => ("ok", String::new()),
            Ok(_) => ("different bytes", String::new()),
            Err(e) => ("cannot read", e.to_string()),
        };
        println!("{}", serde_json::json!({"project": "jito-labs/shredstream-proxy", "sdk": "solana-entry", "version": "2.2.1",
            "transaction": w["transaction"], "result": result, "error": error}));
    }
}
