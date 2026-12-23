"""Fetches Keystone's pinned firmware source into .src/ and runs its Solana message parser."""

import json
import os
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / ".src"
REPO = "KeystoneHQ/keystone3-firmware"
COMMIT = json.loads((HERE.parent / "projects.json").read_text())[REPO]["commit"]


def git(*args, check=True):
    return subprocess.run(
        ["git", "-C", SRC, *args], check=check, stdout=subprocess.PIPE, text=True
    ).stdout.strip()


SRC.mkdir(exist_ok=True)
if not (SRC / ".git").exists():
    git("init", "-q")
    git("remote", "add", "origin", f"https://github.com/{REPO}")
    git("sparse-checkout", "set", "rust")
if git("rev-parse", "-q", "--verify", "HEAD", check=False) != COMMIT:
    git("fetch", "-q", "--depth", "1", "--filter=blob:none", "origin", COMMIT)
    git("checkout", "-q", COMMIT)
# The firmware builds with nightly features. This allows them in the stable compiler.
subprocess.run(
    ["cargo", "run", "--quiet", "--locked"],
    cwd=HERE,
    env={**os.environ, "RUSTC_BOOTSTRAP": "1"},
    check=True,
)
