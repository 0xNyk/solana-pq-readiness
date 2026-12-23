//! Looks for an ML-DSA-44 signature that ml-dsa, aws-lc-rs, solana-ml-dsa and libcrux-ml-dsa judge differently.
//!
//! agree <seconds> <seed> [Wycheproof mldsa_44_verify_test.json]
//!
//! A damaged signature almost always fails the final hash comparison, which hides every other rule. So most cases here use
//! a public key whose t1 is zero. The value that gets hashed then depends only on z and the hint, and anyone can compute a
//! matching hash. Such a signature is accepted or rejected by the limits on z and the hint encoding, and most bad ones here break one rule. A small
//! implementation of FIPS 204 below builds each case and says what the answer must be, so there are five opinions.
use {
    aws_lc_rs::signature::{KeyPair as _, PqdsaKeyPair, ML_DSA_44_SIGNING},
    serde_json::{json, Value},
    sha3::{digest::{ExtendableOutput, Update, XofReader}, Shake128, Shake256},
    std::{collections::BTreeMap, time::{Duration, Instant}},
    validator_bench::{anza_verify, aws_lc_verify, libcrux_verify, ml_dsa_verify},
};

const Q: i64 = 8_380_417;
const G1: i64 = 1 << 17;
const G2: i64 = (Q - 1) / 88;
const LIMIT: i64 = G1 - 39 * 2; // every |z| must be below this
const OMEGA: usize = 80;
type Poly = [i64; 256];

struct Rng(u64);
impl Rng {
    fn next(&mut self) -> u64 { // splitmix64
        self.0 = self.0.wrapping_add(0x9e37_79b9_7f4a_7c15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
        z ^ (z >> 31)
    }
    fn below(&mut self, n: usize) -> usize { (self.next() % n as u64) as usize }
    fn bytes(&mut self, n: usize) -> Vec<u8> { (0..n).map(|_| self.next() as u8).collect() }
    fn pick<T: Copy>(&mut self, items: &[T]) -> T { items[self.below(items.len())] }
}

fn shake256(parts: &[&[u8]], out: &mut [u8]) {
    let mut h = Shake256::default();
    parts.iter().for_each(|p| h.update(p));
    h.finalize_xof().read(out);
}

fn pow(mut b: i64, mut e: i64) -> i64 {
    let mut r = 1;
    while e > 0 { if e & 1 == 1 { r = r * b % Q; } b = b * b % Q; e >>= 1; }
    r
}

fn zetas() -> Poly { std::array::from_fn(|i| pow(1753, i64::from((i as u8).reverse_bits()))) }

fn ntt(w: &mut Poly, zetas: &Poly) {
    let (mut m, mut len) = (0, 128);
    while len >= 1 {
        for start in (0..256).step_by(2 * len) {
            m += 1;
            for j in start..start + len {
                let t = zetas[m] * w[j + len] % Q;
                w[j + len] = (w[j] - t).rem_euclid(Q);
                w[j] = (w[j] + t) % Q;
            }
        }
        len /= 2;
    }
}

fn inverse_ntt(w: &mut Poly, zetas: &Poly) {
    let (mut m, mut len) = (256, 1);
    while len < 256 {
        for start in (0..256).step_by(2 * len) {
            m -= 1;
            for j in start..start + len {
                let t = w[j];
                w[j] = (t + w[j + len]) % Q;
                w[j + len] = (Q - zetas[m]) * (t - w[j + len]).rem_euclid(Q) % Q;
            }
        }
        len *= 2;
    }
    w.iter_mut().for_each(|x| *x = *x * 8_347_681 % Q);
}

/// A public key with t1 = 0, and its matrix.
struct ZeroKey { public: Vec<u8>, tr: [u8; 64], matrix: [[Poly; 4]; 4], plain: [Poly; 4] }

fn zero_key(rng: &mut Rng, zetas: &Poly) -> ZeroKey {
    let mut public = rng.bytes(32);
    let matrix: [[Poly; 4]; 4] = std::array::from_fn(|r| std::array::from_fn(|s| {
        let mut h = Shake128::default();
        h.update(&public);
        h.update(&[s as u8, r as u8]);
        let mut x = h.finalize_xof();
        let (mut out, mut n) = ([0; 256], 0);
        while n < 256 {
            let mut b = [0u8; 3];
            x.read(&mut b);
            let v = i64::from(b[0]) | i64::from(b[1]) << 8 | i64::from(b[2] & 127) << 16;
            if v < Q { out[n] = v; n += 1; }
        }
        out
    }));
    let plain = std::array::from_fn(|r| { let mut p = matrix[r][0]; inverse_ntt(&mut p, zetas); p });
    public.resize(1312, 0);
    let mut tr = [0; 64];
    shake256(&[&public], &mut tr);
    ZeroKey { public, tr, matrix, plain }
}

fn product(key: &ZeroKey, z: &[Poly; 4], zetas: &Poly) -> [Poly; 4] {
    let z = z.map(|mut p| { p.iter_mut().for_each(|x| *x = x.rem_euclid(Q)); ntt(&mut p, zetas); p });
    std::array::from_fn(|r| {
        let mut w: Poly = std::array::from_fn(|i| (0..4).map(|s| key.matrix[r][s][i] * z[s][i] % Q).sum::<i64>() % Q);
        inverse_ntt(&mut w, zetas);
        w
    })
}

fn use_hint(h: bool, r: i64) -> i64 {
    let mut r0 = r % (2 * G2);
    if r0 > G2 { r0 -= 2 * G2; }
    let (r1, r0) = if r - r0 == Q - 1 { (0, r0 - 1) } else { ((r - r0) / (2 * G2), r0) };
    if !h { r1 } else if r0 > 0 { (r1 + 1) % 44 } else { (r1 + 43) % 44 }
}

fn pack(values: impl Iterator<Item = u64>, bits: usize, out: &mut Vec<u8>) {
    let (mut acc, mut n) = (0u64, 0);
    for v in values {
        acc |= v << n;
        n += bits;
        while n >= 8 { out.push(acc as u8); acc >>= 8; n -= 8; }
    }
}

/// Reads the 84 hint bytes in order without checking any rule, and names the FIPS 204 rules that they break. The hash of
/// each case is computed from this reading, so a library that skips the only broken rule would accept the signature.
fn read_hint(y: &[u8]) -> ([[bool; 256]; 4], Vec<&'static str>) {
    let (mut h, mut broken, mut start) = ([[false; 256]; 4], vec![], 0);
    for i in 0..4 {
        let cut = usize::from(y[OMEGA + i]);
        if cut < start { broken.push("hint counts fall"); }
        if cut > OMEGA { broken.push("over 80 hints"); }
        let row = &y[start.min(y.len())..cut.min(y.len()).max(start.min(y.len()))];
        if !row.windows(2).all(|w| w[0] < w[1]) { broken.push("hint order"); }
        for &j in row { h[i][usize::from(j)] = true; }
        start = cut;
    }
    if y[start.min(OMEGA)..OMEGA].iter().any(|b| *b != 0) { broken.push("hint padding"); }
    broken.sort_unstable();
    broken.dedup();
    (h, broken)
}

struct Case { kind: String, public: Vec<u8>, message: Vec<u8>, context: Vec<u8>, signature: Vec<u8>, expected: Option<bool> }

fn crafted(rng: &mut Rng, keys: &[ZeroKey], zetas: &Poly) -> Case {
    let key = &keys[rng.below(keys.len())];
    let any = |rng: &mut Rng| rng.below(2 * LIMIT as usize - 1) as i64 - (LIMIT - 1);
    let mut z = [[0i64; 256]; 4];
    let z_kind = rng.pick(&["random", "random", "zero", "sparse", "at the limit", "over the limit", "steered"]);
    let mut spots = vec![];
    match z_kind {
        "zero" => {}
        "sparse" => for _ in 0..1 + rng.below(4) { z[rng.below(4)][rng.below(256)] = any(rng); },
        _ => z.iter_mut().flatten().for_each(|x| *x = any(rng)),
    }
    match z_kind {
        "at the limit" => for _ in 0..1 + rng.below(8) { z[rng.below(4)][rng.below(256)] = rng.pick(&[LIMIT - 1, 1 - LIMIT, LIMIT - 2, 2 - LIMIT]); },
        "over the limit" => z[rng.below(4)][rng.below(256)] = rng.pick(&[LIMIT, -LIMIT, LIMIT + 1, -LIMIT - 1, G1, 1 - G1, G1 - 1]),
        // Move single values of the product onto the edges where rounding changes.
        "steered" => {
            let w = product(key, &z, zetas);
            for _ in 0..4000 {
                let (row, spot, from) = (rng.below(4), rng.below(256), rng.below(256));
                let edge = rng.below(45) as i64 * 2 * G2 + rng.pick(&[0, 0, 1, -1, G2, G2 + 1, G2 - 1, -G2, 1 - G2, -G2 - 1]);
                // z0 gains d at `from`, so the product gains d times the matrix value that lands on `spot`.
                let a = if spot >= from { key.plain[row][spot - from] } else { Q - key.plain[row][256 + spot - from] };
                let d = (edge - w[row][spot]).rem_euclid(Q) * pow(a, Q - 2) % Q;
                let d = if d > Q / 2 { d - Q } else { d };
                if a % Q != 0 && (z[0][from] + d).abs() < LIMIT { z[0][from] += d; spots.push((row, spot)); break; }
            }
        }
        _ => {}
    }
    // A valid hint: up to 80 positions.
    let count = rng.pick(&[0, 1, 40, 79, 80, 80]);
    // Half the time the steered spot gets a hint, because rounding differs with and without one.
    let hinted = rng.below(2) == 0;
    let mut set = std::collections::BTreeSet::from_iter(spots.iter().copied().filter(|_| hinted));
    while set.len() < count {
        let at = (rng.below(4), rng.below(256));
        if hinted || !spots.contains(&at) { set.insert(at); }
    }
    let mut y = vec![0u8; OMEGA + 4];
    for (n, (_, at)) in set.iter().enumerate() { y[n] = *at as u8; }
    for row in 0..4 { y[OMEGA + row] = set.iter().filter(|(r, _)| *r <= row).count() as u8; }
    let hint_kind = if z_kind == "over the limit" { "valid" } else { rng.pick(&["valid", "valid", "valid", "repeated position", "falling positions", "padding", "falling cuts", "read on", "cut too large", "random bytes"]) };
    let total = usize::from(y[OMEGA + 3]);
    match hint_kind {
        "repeated position" if total >= 2 => { let i = rng.below(total - 1); y[i + 1] = y[i]; }
        "falling positions" if total >= 2 => { let i = rng.below(total - 1); y.swap(i, i + 1); }
        "padding" if total < OMEGA => { let i = total + rng.below(OMEGA - total); y[i] = 1 + rng.below(255) as u8; }
        // All positions rise across the rows, so any reading of them is in order and only the counts are wrong.
        "falling cuts" => {
            let n = 2 + rng.below(79);
            let mut all = std::collections::BTreeSet::new();
            while all.len() < n { all.insert(rng.below(256) as u8); }
            y.fill(0);
            all.iter().enumerate().for_each(|(i, at)| y[i] = *at);
            let high = 1 + rng.below(n);
            let low = rng.below(high);
            let cuts = rng.pick(&[[high, low, n, n], [low, high, low, n], [0, high, low, n]]);
            for i in 0..4 { y[OMEGA + i] = cuts[i] as u8; }
        }
        // Without the limit of 80, a library reads on into the counts. Here those are in order as positions too.
        "read on" => {
            let cuts = [30 + rng.below(20), 52 + rng.below(8), 62 + rng.below(8), 81 + rng.below(4)];
            let mut from = 0;
            for (row, to) in [cuts[0], cuts[1], cuts[2], OMEGA].into_iter().enumerate() {
                let mut all = std::collections::BTreeSet::new();
                while all.len() < to - from { all.insert(rng.below(if row == 3 { cuts[0] } else { 256 }) as u8); }
                all.iter().enumerate().for_each(|(i, at)| y[from + i] = *at);
                y[OMEGA + row] = cuts[row] as u8;
                from = to;
            }
        }
        "cut too large" => { let i = rng.below(4); y[OMEGA + i] = rng.pick(&[81, 82, 84, 128, 255]); }
        "random bytes" => { let i = rng.below(OMEGA + 4); y[i] = rng.next() as u8; }
        _ => {}
    }
    let w = product(key, &z, zetas);
    let (h, mut broken) = read_hint(&y);
    if z.iter().flatten().any(|x| x.abs() >= LIMIT) { broken.push("z limit"); }
    let mut w1 = vec![];
    for r in 0..4 { pack((0..256).map(|i| use_hint(h[r][i], w[r][i]) as u64), 6, &mut w1); }
    let (n, c) = (if rng.below(50) == 0 { rng.below(8192) } else { rng.below(200) }, rng.pick(&[32, 32, 32, 0, 1, 255]));
    let (message, context) = (rng.bytes(n), rng.bytes(c));
    let (mut mu, mut hash) = ([0; 64], [0; 32]);
    shake256(&[&key.tr, &[0, context.len() as u8], &context, &message], &mut mu);
    shake256(&[&mu, &w1], &mut hash);
    let mut signature = hash.to_vec();
    pack(z.iter().flatten().map(|x| (G1 - x) as u64), 18, &mut signature);
    signature.extend(&y);
    if rng.below(16) == 0 { signature[rng.below(32)] ^= 1 << rng.below(8); broken.push("hash"); }
    let expected = broken.is_empty();
    let kind = match broken[..] {
        [] if spots.is_empty() => format!("valid, z {z_kind}"),
        [] => format!("valid, z on a rounding edge {} a hint", if hinted { "with" } else { "without" }),
        [only] => format!("breaks only: {only}"),
        _ => "breaks several rules".into(),
    };
    Case { kind, public: key.public.clone(), message, context, signature, expected: Some(expected) }
}

/// A signature from a real key, sometimes damaged. A change anywhere must be fatal.
fn signed(rng: &mut Rng, keys: &[PqdsaKeyPair]) -> Case {
    let key = &keys[rng.below(keys.len())];
    let n = rng.below(200);
    let (mut message, context) = (rng.bytes(n + 1), rng.bytes(32));
    let mut signature = vec![0; 2420];
    key.sign_with_context(&message, &context, &mut signature).unwrap();
    let mut public = key.public_key().as_ref().to_vec();
    let what = rng.pick(&["untouched", "signature bit", "public key bit", "message bit", "signature length"]);
    let bit = 1 << rng.below(8);
    match what {
        "signature bit" => { let i = rng.below(2420); signature[i] ^= bit; }
        "public key bit" => { let i = rng.below(1312); public[i] ^= bit; }
        "message bit" => { let i = rng.below(message.len()); message[i] ^= bit; }
        "signature length" => { let n = rng.pick(&[0, 32, 2336, 2419, 2421]); signature.resize(n, 0); }
        _ => {}
    }
    Case { kind: format!("signed, {what}"), public, message, context, signature, expected: Some(what == "untouched") }
}

type Tally = BTreeMap<String, [u64; 2]>;

fn judge(case: &Case, tally: &mut Tally, problems: &mut Vec<Value>) {
    let answers = [ml_dsa_verify, aws_lc_verify, anza_verify, libcrux_verify].map(|verify| verify(&case.public, &case.message, &case.context, &case.signature));
    let [a, b, c, d] = answers;
    let entry = tally.entry(case.kind.clone()).or_default();
    entry[0] += 1;
    entry[1] += u64::from(answers == [true; 4]);
    if answers != [a; 4] || case.expected.is_some_and(|e| e != a) {
        problems.push(json!({ "kind": case.kind, "ml_dsa": a, "aws_lc_rs": b, "solana_ml_dsa": c, "libcrux_ml_dsa": d, "expected": case.expected, "public": hex(&case.public),
            "message": hex(&case.message), "context": hex(&case.context), "signature": hex(&case.signature) }));
    }
}

fn hex(b: &[u8]) -> String { b.iter().map(|x| format!("{x:02x}")).collect() }
fn unhex(v: &Value) -> Vec<u8> {
    let s = v.as_str().unwrap_or("");
    (0..s.len()).step_by(2).map(|i| u8::from_str_radix(&s[i..i + 2], 16).unwrap()).collect()
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let (seconds, seed): (u64, u64) = (args[0].parse().unwrap(), args[1].parse().unwrap());
    let (mut published, mut problems) = (Tally::new(), vec![]);
    if let Some(path) = args.get(2) {
        let file: Value = serde_json::from_slice(&std::fs::read(path).unwrap()).unwrap();
        for group in file["testGroups"].as_array().unwrap() {
            for t in group["tests"].as_array().unwrap() {
                let result = t["result"].as_str().unwrap();
                judge(&Case { kind: format!("marked {result}"), public: unhex(&group["publicKey"]), message: unhex(&t["msg"]), context: unhex(&t["ctx"]),
                    signature: unhex(&t["sig"]), expected: match result { "valid" => Some(true), "invalid" => Some(false), _ => None } }, &mut published, &mut problems);
            }
        }
    }
    let end = Instant::now() + Duration::from_secs(seconds);
    let threads = std::thread::available_parallelism().unwrap().get() as u64;
    let results: Vec<_> = std::thread::scope(|scope| {
        let workers: Vec<_> = (0..threads).map(|t| scope.spawn(move || {
            let (mut rng, zetas, mut tally, mut problems) = (Rng(seed.wrapping_mul(1 << 20).wrapping_add(t).wrapping_mul(0x9e37_79b9)), zetas(), Tally::new(), vec![]);
            let real: Vec<_> = (0..32).map(|_| PqdsaKeyPair::generate(&ML_DSA_44_SIGNING).unwrap()).collect();
            while Instant::now() < end && problems.len() < 20 {
                // New keys all the time, so the matrix varies too.
                let zero: Vec<_> = (0..4).map(|_| zero_key(&mut rng, &zetas)).collect();
                for _ in 0..64 { judge(&crafted(&mut rng, &zero, &zetas), &mut tally, &mut problems); }
                for _ in 0..8 { judge(&signed(&mut rng, &real), &mut tally, &mut problems); }
            }
            (tally, problems)
        })).collect();
        workers.into_iter().map(|w| w.join().unwrap()).collect()
    });
    let mut built = Tally::new();
    for (tally, mut found) in results {
        for (k, v) in tally { let e = built.entry(k).or_default(); e[0] += v[0]; e[1] += v[1]; }
        problems.append(&mut found);
    }
    let sum = |t: &Tally, i: usize| t.values().map(|v| v[i]).sum::<u64>();
    println!("{}", serde_json::to_string_pretty(&json!({
        "seed": seed, "cases": sum(&built, 0), "accepted": sum(&built, 1), "wrong_answers": problems.len(), "published_cases": sum(&published, 0),
        "published": published, "built": built, "problems": problems.iter().take(20).collect::<Vec<_>>(),
    })).unwrap());
    if !problems.is_empty() { std::process::exit(1); }
}
