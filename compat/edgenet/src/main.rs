// The Edgenet reference branch, apfitzge/agave, patches agave-transaction-view to a commit that reads V2.
// Cargo.toml repeats the branch's patches and Cargo.lock starts from its lockfile.
use agave_transaction_view::transaction_view::TransactionView;
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};

fn main() {
    let wires: Vec<Value> = serde_json::from_str(include_str!("../../wires.json")).unwrap();
    for item in wires {
        let wire = STANDARD.decode(item["wire"].as_str().unwrap()).unwrap();
        let (result, error) = match TransactionView::try_new_sanitized(wire.as_slice()) {
            Ok(view) if item["format"] == "v2" && view.version() as u8 != 2 => ("cannot read", "Not decoded as V2".into()),
            Ok(_) => ("ok", String::new()),
            Err(e) => ("cannot read", format!("{e:?}")),
        };
        println!("{}", json!({"project": "apfitzge/agave", "sdk": "agave-transaction-view", "version": "c166a83a", "transaction": item["transaction"], "result": result, "error": error}));
    }
}
