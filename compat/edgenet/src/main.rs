// The Edgenet reference branch, apfitzge/agave, patches agave-transaction-view to a commit that reads V2.
// Cargo.toml repeats the branch's patches and Cargo.lock starts from its lockfile.
use agave_transaction_view::transaction_view::TransactionView;
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};

// Decode the captured transfer independently of Kit and SolPQ's TypeScript reader.
// Only the message and transfer are checked here, not signatures or finality.
fn payment() {
    let record: Value = serde_json::from_str(include_str!("../../../data/payment.json")).unwrap();
    let wire = STANDARD.decode(record["wire"].as_str().unwrap()).unwrap();
    let view = TransactionView::try_new_sanitized(wire.as_slice()).unwrap();
    assert_eq!(view.version() as u8, 2);
    assert_eq!(view.num_instructions(), 1);
    let keys = view.static_account_keys();
    let ix = view.instructions_iter().next().unwrap();
    assert_eq!(keys[ix.program_id_index as usize].to_string(), "11111111111111111111111111111111");
    assert_eq!(ix.accounts.len(), 2);
    assert_eq!(ix.data.len(), 12);
    assert_eq!(ix.data[..4], 2u32.to_le_bytes());
    let transfer = json!({
        "source": keys[ix.accounts[0] as usize].to_string(),
        "destination": keys[ix.accounts[1] as usize].to_string(),
        "lamports": u64::from_le_bytes(ix.data[4..].try_into().unwrap()),
    });
    assert_eq!(transfer, record["transfer"]);
    println!("{}", json!({"transfer":transfer,"message":STANDARD.encode(view.message_data())}));
}

fn main() {
    if std::env::args().nth(1).as_deref() == Some("--payment") {
        return payment();
    }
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
