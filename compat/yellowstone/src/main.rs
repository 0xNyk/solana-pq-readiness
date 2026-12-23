// Sends each saved transaction through Yellowstone's own converters: to its gRPC message and back.
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};
use solana_transaction::versioned::VersionedTransaction;
use yellowstone_grpc_geyser::plugin::{convert_from, convert_to};

fn main() {
    let wires: Vec<Value> = serde_json::from_str(include_str!("../../wires.json")).unwrap();
    let invalid: Value = serde_json::from_str(include_str!("../../invalid.json")).unwrap();
    let limits = invalid["vectors"].as_array().unwrap().iter().filter(|v| v["kind"] == "valid");
    let items = wires.iter().map(|w| (&w["transaction"], w)).chain(limits.map(|v| (&v["name"], v)));
    for (name, item) in items {
        let wire = STANDARD.decode(item["wire"].as_str().unwrap()).unwrap();
        let (result, error) = match wincode::deserialize::<VersionedTransaction>(&wire) {
            // The plugin receives this type from the validator, so a format it lacks never gets further.
            Err(e) => ("not supported", e.to_string()),
            Ok(tx) => match convert_from::create_tx_versioned(convert_to::create_transaction(&tx)) {
                Err(e) => ("lost", e.to_string()),
                Ok(back) if wincode::serialize(&back).unwrap() == wire => ("ok", String::new()),
                Ok(_) => ("different bytes", String::new()),
            },
        };
        println!("{}", json!({"stream": "yellowstone-grpc", "version": "18.0.2", "format": item["format"], "name": name, "result": result, "error": error}));
    }
}
