// Reads each transaction with the exact agave-transaction-view version that each validator locks.
// Validators only read, so there is no byte round trip. projects.json records the lock entries.
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};

type Read = fn(&[u8]) -> Result<(), String>;

fn view10(wire: &[u8]) -> Result<(), String> {
    view10::transaction_view::TransactionView::try_new_sanitized(wire).map(|_| ()).map_err(|e| format!("{e:?}"))
}
fn view7(wire: &[u8]) -> Result<(), String> {
    // The limits this validator sets in runtime-transaction/src/sanitize_config.rs.
    let config = view7::sanitize::SanitizeConfig {
        min_requested_heap_size: 32 * 1024,
        max_requested_heap_size: 256 * 1024,
        max_instructions: 64,
        max_accounts_per_instruction: 255,
    };
    view7::transaction_view::TransactionView::try_new_sanitized(wire, &config).map(|_| ()).map_err(|e| format!("{e:?}"))
}
fn view3(wire: &[u8]) -> Result<(), String> {
    view3::transaction_view::TransactionView::try_new_sanitized(wire, true).map(|_| ()).map_err(|e| format!("{e:?}"))
}

fn main() {
    let projects: [(&str, &str, Read); 7] = [
        ("anza-xyz/agave", "10.1.0", view10),
        ("jito-foundation/jito-solana", "10.1.0", view10),
        ("harmonic/salsa", "10.1.0", view10),
        ("firedancer-io/agave", "10.1.0", view10),
        ("rakurai-io/rakurai-validator", "10.1.0", view10),
        ("anza-xyz/agave-block-production", "7.0.0", view7),
        ("paladin-bladesmith/paladin-solana", "3.1.4", view3),
    ];
    let wires: Vec<Value> = serde_json::from_str(include_str!("../../wires.json")).unwrap();
    // Services that hand raw transactions to these releases. See untested.json.
    let carriers: [(&str, Read); 2] = [("10.1.0", view10), ("7.0.0", view7)];
    let rows = projects.into_iter().map(|(project, version, read)| ("project", project, version, read))
        .chain(carriers.into_iter().map(|(version, read)| ("carrier", "views", version, read)));
    for (key, value, version, read) in rows {
        for item in &wires {
            let wire = STANDARD.decode(item["wire"].as_str().unwrap()).unwrap();
            let (result, error) = match read(&wire) {
                Ok(()) => ("ok", String::new()),
                Err(e) => ("cannot read", e),
            };
            println!("{}", json!({key: value, "sdk": "agave-transaction-view", "version": version, "transaction": item["transaction"], "result": result, "error": error}));
        }
    }
}
