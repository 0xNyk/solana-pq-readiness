import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { pulse } from "../lib/pulse";
import { retain } from "../lib/pulseHistory";

const git = (...args: string[]) =>
  execFileSync("git", args, { encoding: "utf8" }).trim();
const file = "data/pulse-history.json";
const inputs = [
  "scoreboard",
  "reviewed-retests",
  "allbridge-reader",
  "resolved-dependencies",
  "sync-base",
  "validator-releases",
  "protocol-map",
  "project-updates",
  "infra-manifests",
];
git(
  "diff",
  "--quiet",
  "HEAD",
  "--",
  ...inputs.map((name) => "data/" + name + ".json"),
);
const history = JSON.parse(readFileSync(file, "utf8"));
const result = retain(history, pulse.events, git("rev-parse", "HEAD"));
writeFileSync(file, JSON.stringify(result, null, 2) + "\n");
console.log(
  "New Pulse revisions retained",
  result.events.length - history.events.length,
);
