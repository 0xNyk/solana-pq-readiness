#!/usr/bin/env python3
"""Build Agave's signature checks and shredder at one commit, time them here and save the results.

See README.md for the build tools, what each figure includes and what it leaves out.
"""
import argparse, hashlib, json, os, platform, re, shutil, statistics, subprocess, time, urllib.request
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO, COMMIT = "https://github.com/anza-xyz/agave-block-production", "6f54b247b0a5ebcf26bf4ed6cc4bca1f69ffb5d7"
PULL, SOURCE = "refs/pull/131/head", HERE / ".src/agave"
RUNS = 3
# Google's published ML-DSA-44 test cases.
CASES = "https://raw.githubusercontent.com/C2SP/wycheproof/cb2308fa39a7451e03405ef4796d62dc9924d82d/testvectors_v1/mldsa_44_verify_test.json"
CASES_SHA256 = "f70759c95146ff3057ae9708438f6e8d25ba822e3af11d2e87bb20d9a9c39d0e"
BUSY = 0.10  # other programs may use at most this share of the machine when a run starts
# Agave's own settings at this commit (.cargo/config.toml). They replace any flags set on this machine.
FLAGS = {("Linux", "x86_64"): "-Ctarget-cpu=x86-64-v2", ("Darwin", "arm64"): "-Clinker-plugin-lto=no"}


def out(*command, **options):
    return subprocess.run(command, check=True, capture_output=True, text=True, **options).stdout.strip()


def fetch():
    if not SOURCE.exists():
        part = SOURCE.with_name("agave.part")  # renamed once complete, so a broken download is never used
        shutil.rmtree(part, ignore_errors=True)
        part.mkdir(parents=True)
        out("git", "init", "--quiet", cwd=part)
        out("git", "fetch", "--quiet", "--depth", "1", REPO, COMMIT, cwd=part)
        out("git", "checkout", "--quiet", COMMIT, cwd=part)
        part.rename(SOURCE)
    if out("git", "rev-parse", "HEAD", cwd=SOURCE) != COMMIT or out("git", "status", "--porcelain", cwd=SOURCE):
        raise SystemExit(f"{SOURCE} is not a clean copy of {COMMIT}")


def build(flags):
    """Build with exactly these flags, whatever this machine's own Cargo settings say, and return the program."""
    env = {k: v for k, v in os.environ.items() if k not in ("CARGO_ENCODED_RUSTFLAGS", "CARGO_BUILD_TARGET") and not k.startswith("CARGO_PROFILE_")}
    program = HERE / "target/release/validator-bench"
    program.unlink(missing_ok=True)  # never measure an older build
    subprocess.run(["cargo", "build", "--release", "--locked", "--target-dir", str(HERE / "target")], cwd=HERE, check=True, env={**env, "RUSTFLAGS": flags})
    if not program.exists(): raise SystemExit(f"Cargo did not write {program}. Remove build.target from your Cargo settings")
    return program


def is_virtual():
    if platform.system() == "Darwin": return out("sysctl", "-n", "kern.hv_vmm_present") == "1"
    if not shutil.which("systemd-detect-virt"): return None  # unknown
    return subprocess.run(["systemd-detect-virt", "--vm", "--quiet"]).returncode == 0


def machine():
    logical = os.cpu_count()
    if platform.system() == "Darwin":
        cpu, cores = out("sysctl", "-n", "machdep.cpu.brand_string"), int(out("sysctl", "-n", "hw.physicalcpu"))
    else:
        facts = dict(re.findall(r"^\s*([^:\n]+):\s*(.*)$", out("lscpu", env={**os.environ, "LC_ALL": "C"}), re.M))
        cpu = facts.get("Model name") or platform.machine()
        cores = logical // int(facts.get("Thread(s) per core", 1))
    return {"cpu": cpu, "physical_cores": cores, "logical_cores": logical, "virtual_machine": is_virtual(),
            "system": f"{platform.system()} {platform.release()} {platform.machine()}",
            "distribution": platform.freedesktop_os_release()["PRETTY_NAME"] if platform.system() == "Linux" else f"macOS {platform.mac_ver()[0]}",
            "c_compiler": out("cc", "--version").splitlines()[0]}


def source():
    """The version of this benchmark, and whether its files were edited since."""
    return {"commit": out("git", "rev-parse", "HEAD", cwd=HERE), "edited": bool(out("git", "status", "--porcelain", "--untracked-files=no", ".", cwd=HERE))}


def busy(seconds=5):
    """Share of the whole machine in use, from 0 to 1."""
    if platform.system() == "Darwin":
        idle = re.findall(r"([\d.]+)% idle", out("top", "-l", "2", "-n", "0", "-s", str(seconds)))[-1]
        return round(1 - float(idle) / 100, 3)
    def read():
        t = [int(x) for x in Path("/proc/stat").read_text().split("\n", 1)[0].split()[1:9]]
        return sum(t), t[3] + t[4]
    total, idle = read()
    time.sleep(seconds)
    total2, idle2 = read()
    return round(1 - (idle2 - idle) / (total2 - total), 3)


def settle(allow_busy, tries=12):
    """Wait up to a minute for the machine to go quiet."""
    for _ in range(tries):
        share = busy()
        if share <= BUSY: return share
    if allow_busy: return share
    raise SystemExit(f"other programs use {share:.0%} of this machine. Close them, or pass --allow-busy to save a result marked as not idle")


def threads(cores, logical):
    """Powers of two, plus every physical core and every logical core."""
    return sorted({n for n in (2 ** i for i in range(16)) if n < logical} | {cores, logical})


def agreement(program, seconds, seed):
    path = HERE / ".src/mldsa_44_verify_test.json"
    if not path.exists(): path.write_bytes(urllib.request.urlopen(CASES, timeout=60).read())
    if hashlib.sha256(path.read_bytes()).hexdigest() != CASES_SHA256: raise SystemExit(f"{path} is not the pinned file")
    done = subprocess.run([str(program), str(seconds), str(seed), str(path)], stdout=subprocess.PIPE, text=True)  # exits 1 on a wrong answer
    if not done.stdout: raise SystemExit("the search stopped before it finished")
    return {"published_source": CASES, "seconds": seconds, **json.loads(done.stdout)}


def merge(runs):
    """Combine the same figure from every run: the median run, all run medians, and the usual p10 and p90 within a run."""
    first = runs[0]
    if isinstance(first, dict) and "p50" in first:
        middle = lambda q: statistics.median(r[q] for r in runs)
        return {"median": middle("p50"), "run_medians": sorted(r["p50"] for r in runs), "p10": middle("p10"), "p90": middle("p90"), "samples_per_run": first["samples"]}
    if isinstance(first, dict): return {k: merge([r[k] for r in runs]) for k in first}
    if isinstance(first, list): return [merge(list(r)) for r in zip(*runs, strict=True)]
    if any(r != first for r in runs): raise ValueError(f"a fixed value changed between runs: {runs}")
    return first


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("name", help="name of the result file, such as epyc-9354p")
    p.add_argument("--part", choices=["speed", "cost", "agreement"], default="speed", help="what to run, as README.md explains")
    p.add_argument("--seconds", type=int, default=60, help="how long to search for a disagreement")
    p.add_argument("--seed", type=int, default=1, help="where the search for a disagreement starts")
    p.add_argument("--target-cpu", help="compile the Rust code for another CPU level than Agave does, such as native")
    p.add_argument("--allow-busy", action="store_true", help="measure although other programs are running")
    a = p.parse_args()
    if not re.fullmatch(r"[a-z0-9-]+", a.name): raise SystemExit("use lowercase letters, digits and dashes")
    host = machine()
    fetch()
    flags = f"-Ctarget-cpu={a.target_cpu}" if a.target_cpu else FLAGS.get((platform.system(), platform.machine()), "")
    program = build(flags)
    shares, runs = [], []
    if a.part == "agreement":
        measured = agreement(program.with_name("agree"), a.seconds, a.seed)
    else:
        command = [str(program.with_name("cost"))] if a.part == "cost" else [str(program), *map(str, threads(host["physical_cores"], host["logical_cores"]))]
        for _ in range(RUNS):
            shares.append(settle(a.allow_busy))
            runs.append(json.loads(out(*command)))
        measured = {"idle": max(shares) <= BUSY, "machine_in_use_before_each_run": shares, "runs": RUNS, **merge(runs)}
    result = {"measured_at": datetime.now(timezone.utc).strftime("%Y-%m-%d"), "benchmark": source(), "agave": {"repo": REPO, "commit": COMMIT, "pull": PULL},
              "rustc": out("rustc", "-V", cwd=HERE), "rustflags": flags, "machine": host, "part": a.part, **measured}
    path = HERE / ("results/" + a.name + ("" if a.part == "speed" else f"-{a.part}") + ".json")
    path.parent.mkdir(exist_ok=True)
    path.write_text(json.dumps(result, indent=1) + "\n")
    print(f"saved {path}")
    if measured.get("wrong_answers"): raise SystemExit("a library gave an unexpected answer. The saved file lists the cases")


if __name__ == "__main__": main()
