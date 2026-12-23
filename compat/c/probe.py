"""Builds the parsers of Firedancer, two of its forks and Ledger's Solana app from pinned source and runs them.

None of these C programs has a package to install, so this fetches the exact commits into .src/.
"""
import base64, json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / ".src"
FD_FOLDERS = ["src/ballet/txn", "src/ballet/ed25519", "src/ballet/sha256", "src/ballet/sha512", "src/ballet/bigint", "src/ballet/fiat-crypto", "src/ballet/base58", "src/util"]
SOURCES = {
    "firedancer": ("firedancer-io/firedancer", "ba6d899ed8c3a44c241da7b6edea33708d9123a1", FD_FOLDERS),  # v26.12.1
    # Forks that ship their own validator binary. Each builds with the same parser harness.
    "harmonic-samba": ("harmonic/samba", "26f7cfcc22394e59f9684fa587dc0d0185751bff", FD_FOLDERS),  # v26.11.4-harmonic
    "firebam": ("jito-foundation/firebam", "8d371ad5367815a2487475ebbe01119fdce7e8a1", FD_FOLDERS),  # v26.12.1
    "app-solana": ("LedgerHQ/app-solana", "b53591062dca08c5440f59d978da44f69291a982", ["libsol"]),  # 1.18.1
    "ledger-sdk": ("LedgerHQ/ledger-secure-sdk", "a4e2abd33bebc6c7344f96c51f8b66368c4d2233", ["lib_standard_app", "libraries/data"]),
}
# Binary name, reported SDK name and version, in output order.
PARSERS = (
    ("firedancer", "Firedancer", "26.12.1"),
    ("harmonic-samba", "Harmonic Firedancer", "26.11.4"),
    ("firebam", "FireBAM", "26.12.1"),
    ("ledger", "Ledger Solana app", "1.18.1"),
)
FD_PARSERS = [name for name, _, _ in PARSERS if name != "ledger"]
# Stand-ins for device headers: logging does nothing, clearing memory is memset.
SHIM = {
    "os_print.h": "#pragma once\n#define PRINTF(...) ((void) 0)\n",
    "os_utils.h": "#pragma once\n#include <string.h>\n#define explicit_bzero(p, n) memset((p), 0, (n))\n"
    "#define U4BE_ENCODE(b, o, v) do { (b)[(o)] = (v) >> 24; (b)[(o) + 1] = (v) >> 16; (b)[(o) + 2] = (v) >> 8; (b)[(o) + 3] = (v); } while (0)\n",
    "macros.h": "#pragma once\n",
}


def sh(*command, **kw):
    done = subprocess.run([str(c) for c in command], capture_output=True, text=True, **kw)
    if done.returncode: raise SystemExit(f"{' '.join(map(str, command))[:300]}\n{done.stderr[-3000:]}")
    return done.stdout


def fetch(name):
    repo, commit, folders = SOURCES[name]
    folder = SRC / name
    if not (folder / ".git").exists():
        sh("git", "init", "-q", folder)
        sh("git", "-C", folder, "remote", "add", "origin", f"https://github.com/{repo}")
        sh("git", "-C", folder, "sparse-checkout", "set", *folders)
    if subprocess.run(["git", "-C", folder, "rev-parse", "-q", "--verify", "HEAD"], capture_output=True, text=True).stdout.strip() != commit:
        sh("git", "-C", folder, "fetch", "-q", "--depth", "1", "--filter=blob:none", "origin", commit)
        sh("git", "-C", folder, "checkout", "-q", commit)


def build(work):
    # Ask xcrun for the SDK that belongs to the compiler. The default one can be newer than its linker.
    if sys.platform == "darwin": os.environ.setdefault("SDKROOT", sh("xcrun", "--sdk", "macosx", "--show-sdk-path").strip())
    sol, sdk = SRC / "app-solana", SRC / "ledger-sdk"
    for name in FD_PARSERS:
        fd = SRC / name
        sh("cc", "-std=c17", "-O1", "-w", "-DFD_HAS_HOSTED=1", "-I", fd, HERE / "firedancer.c", fd / "src/ballet/txn/fd_txn_parse.c", "-o", work / name)
    for name, text in SHIM.items(): (work / name).write_text(text)
    lib = sol / "libsol"
    files = [f for f in [*lib.glob("*.c"), *lib.glob("mock/*.c")] if not f.name.endswith("_test.c")]
    sh("cc", "-std=gnu11", "-O1", "-w", "-include", work / "os_utils.h", "-I", work, *(f"-I{d}" for d in (lib / "include", lib / "mock", lib, sdk / "lib_standard_app")),
       HERE / "ledger.c", *files, sdk / "lib_standard_app/base58.c", "-o", work / "ledger")


def message_of(wire, fault):
    """The part of a V1 or V2 transaction that gets signed, or None when the fault is outside it."""
    if wire[0] not in (129, 130): return wire[1 + 64 * wire[0]:]  # legacy and V0 start with their signatures
    if fault in ("Unknown signature type", "Public key does not match the address"): return None
    at = 42 + 32 * wire[41] + 4 * int.from_bytes(wire[4:8], "little").bit_count()
    heads = [wire[at + 4 * i:at + 4 * i + 4] for i in range(wire[40])]
    end = at + 4 * len(heads) + sum(h[1] + h[2] + 256 * h[3] for h in heads)
    # The missing or extra byte sits in the signatures, so make the same change to the message.
    return wire[:end - 1] if fault == "Last byte missing" else wire[:end] + b"\0" if fault == "One extra byte at the end" else wire[:end]


def main():
    SRC.mkdir(exist_ok=True)
    with ThreadPoolExecutor() as pool: list(pool.map(fetch, SOURCES))
    wires = json.loads((HERE.parent / "wires.json").read_text())
    vectors = json.loads((HERE.parent / "invalid.json").read_text())["vectors"]
    items = [({"transaction": w["transaction"]}, base64.b64decode(w["wire"]), "") for w in wires]
    items += [({"format": v["format"], "vector": v["name"]}, base64.b64decode(v["wire"]), v["name"]) for v in vectors]
    with tempfile.TemporaryDirectory() as folder:
        work = Path(folder)
        build(work)
        for name, sdk, version in PARSERS:
            given = [(i, data if name in FD_PARSERS else message_of(data, fault)) for i, (_, data, fault) in enumerate(items)]
            out = sh(work / name, input="".join(f"{i}\t{d.hex()}\n" for i, d in given if d is not None))
            answers = {}
            expected = {i for i, data in given if data is not None}
            for line in out.splitlines():
                index, verdict, error = line.split("\t")
                i = int(index)
                if i in answers or verdict not in {"accepted", "blind", "refused"}:
                    raise ValueError(f"{sdk}: invalid parser response for input {i}")
                answers[i] = (verdict, error)
            if set(answers) != expected:
                raise ValueError(f"{sdk}: incomplete or unexpected parser responses")
            for i, (row, _, _) in enumerate(items):
                verdict, error = answers.get(i, ("not applicable", ""))
                if "transaction" in row: result = {"result": {"accepted": "ok", "blind": "blind signing"}.get(verdict, "cannot read")}
                else: result = {"refused_by": {"accepted": "nothing", "refused": "read"}.get(verdict, verdict)}
                print(json.dumps({"sdk": sdk, "version": version, **row, **result, "error": error}))


if __name__ == "__main__": main()
