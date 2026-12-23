// Shared by the project probes: read each saved transaction, write it back and print one row per result.
import { readFileSync } from "node:fs";

const wires = JSON.parse(readFileSync(new URL("wires.json", import.meta.url)));
const message = (error) => String(error?.message ?? error).split("\n")[0];

export async function check(project, sdk, version, { read, write, isV2 }) {
  for (const { transaction, wire, format } of wires) {
    const bytes = Buffer.from(wire, "base64");
    const row = { project, sdk, version, transaction, result: "ok", error: "" };
    try {
      const decoded = await read(Buffer.from(bytes));
      if (format === "v2" && !isV2(decoded))
        throw new Error("Not decoded as V2");
      try {
        if (!Buffer.from(await write(decoded)).equals(bytes))
          row.result = "different bytes";
      } catch (error) {
        Object.assign(row, { result: "read only", error: message(error) });
      }
    } catch (error) {
      Object.assign(row, { result: "cannot read", error: message(error) });
    }
    console.log(JSON.stringify(row));
  }
}

/** Read signed transactions of exactly 8 and 12 KiB. These results never change a score. */
export async function checkSizes(project, { read, write, isV2 }) {
  const sizes = JSON.parse(
    readFileSync(new URL("sizes.json", import.meta.url)),
  );
  for (const { bytes, signers, wire } of sizes) {
    const source = Buffer.from(wire, "base64");
    let ok = false;
    try {
      const decoded = await read(Buffer.from(source));
      ok = isV2(decoded) && Buffer.from(await write(decoded)).equals(source);
    } catch {
      // A refusal is the result.
    }
    console.log(JSON.stringify({ sized: project, bytes, signers, ok }));
  }
}
