// Agave's validator reads incoming transactions through this crate. It only parses, so there is no byte round trip.
use agave_transaction_view::transaction_view::TransactionView;
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::{json, Value};

const SDK: &str = "agave-transaction-view";
const VERSION: &str = "10.1.0";

fn main() {
    let wires: Vec<Value> = serde_json::from_str(include_str!("../../wires.json")).unwrap();
    for item in wires {
        let wire = STANDARD.decode(item["wire"].as_str().unwrap()).unwrap();
        let (result, error) = match TransactionView::try_new_sanitized(wire.as_slice()) {
            Ok(_) => ("ok", String::new()),
            Err(e) => ("cannot read", format!("{e:?}")),
        };
        println!("{}", json!({"sdk": SDK, "version": VERSION, "transaction": item["transaction"], "result": result, "error": error}));
    }
    let invalid: Value = serde_json::from_str(include_str!("../../invalid.json")).unwrap();
    for item in invalid["vectors"].as_array().unwrap() {
        let wire = STANDARD.decode(item["wire"].as_str().unwrap()).unwrap();
        let (refused_by, error) = match TransactionView::try_new_unsanitized(wire.as_slice()) {
            Err(e) => ("read", format!("{e:?}")),
            Ok(view) => match view.sanitize() {
                Err(e) => ("check", format!("{e:?}")),
                Ok(_) => ("nothing", String::new()),
            },
        };
        println!("{}", json!({"sdk": SDK, "version": VERSION, "format": item["format"], "vector": item["name"], "refused_by": refused_by, "error": error}));
    }
}
