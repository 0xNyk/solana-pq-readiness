// Read every saved transaction with one released version of solana-transaction.
// Projects that receive decoded transactions, or ask an RPC server for them, can hold only what this type can hold.
use base64::{engine::general_purpose::STANDARD, Engine};
use solana_transaction::versioned::VersionedTransaction;

fn main() {
    let version = env!("CARGO_PKG_DESCRIPTION");
    let wires: serde_json::Value = serde_json::from_str(include_str!("../wires.json")).unwrap();
    for w in wires.as_array().unwrap() {
        let bytes = STANDARD.decode(w["wire"].as_str().unwrap()).unwrap();
        // Shipstern's preconf source and Triton's preconfs client decode feeds
        // with this same call at 4.3.0.
        let (result, error) = match wincode::deserialize_exact::<VersionedTransaction>(&bytes) {
            Ok(tx) if wincode::serialize(&tx).unwrap() == bytes => ("ok", String::new()),
            Ok(_) => ("different bytes", String::new()),
            Err(e) => ("cannot read", e.to_string()),
        };
        let row = |key: &str, value: &str| {
            println!("{}", serde_json::json!({key: value, "sdk": "solana-transaction", "version": version,
                "transaction": w["transaction"], "result": result, "error": error}));
        };
        row("carrier", "crates");
        if version == "4.3.0" {
            row("project", "rpcpool/preconfs-client");
            row("project", "solana-rpc/shipstern");
        }
    }
}
