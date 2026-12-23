//! Reads one block per line (entry sizes in bytes) and prints batches, data shreds and code shreds.
//! Entries are packed the way Agave's broadcast stage packs them: up to two full FEC sets per batch.
use std::io::BufRead;
use solana_hash::Hash;
use solana_keypair::Keypair;
use solana_ledger::shred::{ProcessShredsStats, Shredder};

const TARGET: usize = 2 * 32 * 963;

fn main() {
    let (key, bytes) = (Keypair::new(), vec![7u8; 1 << 20]);
    for line in std::io::stdin().lock().lines() {
        let sizes: Vec<usize> = line.unwrap().split_whitespace().map(|v| v.parse().unwrap()).collect();
        let (mut batches, mut size) = (vec![], 8);
        for s in sizes {
            if size > 8 && size + s > TARGET { batches.push(size); size = 8; }
            size += s;
        }
        batches.push(size);
        let shredder = Shredder::new(1, 0, 0, 0).unwrap();
        let (mut root, mut data, mut code) = (Hash::default(), 0u32, 0u32);
        for (i, len) in batches.iter().enumerate() {
            let shreds = shredder.make_shreds_from_data_slice(&key, &bytes[..*len], i + 1 == batches.len(), root, data, code, &mut ProcessShredsStats::default()).unwrap();
            data += shreds.iter().filter(|s| s.is_data()).count() as u32;
            code += shreds.iter().filter(|s| s.is_code()).count() as u32;
            root = shreds.last().unwrap().merkle_root().unwrap();
        }
        println!("{} {} {}", batches.len(), data, code);
    }
}
