import { readFileSync } from "node:fs";
import {
  transactionInput,
  type RpcTransaction,
  type SampledBlock,
} from "./rpc.ts";

type Example = Omit<RpcTransaction, "transaction"> & {
  slot: number;
  transaction: string;
};

// A group contains only the saved transactions from that slot.
export function offlineSamples(): SampledBlock[] {
  const file = new URL(
    "../fixtures/replay-examples-full.json",
    import.meta.url,
  );
  const examples: Record<string, Example> = JSON.parse(
    readFileSync(file, "utf8"),
  );
  const groups = new Map<number, SampledBlock>();
  for (const { slot, transaction, ...fields } of Object.values(examples)) {
    if (!Number.isSafeInteger(slot) || slot < 0)
      throw new Error("Invalid fixture slot");
    const group: SampledBlock = groups.get(slot) ?? {
      slot,
      source: "offline",
      blockTime: null,
      txs: [],
    };
    group.txs.push(
      transactionInput(
        { ...fields, transaction: [transaction, "base64"] },
        slot,
      ),
    );
    groups.set(slot, group);
  }
  if (!groups.size) throw new Error("No saved transactions");
  return [...groups.values()].sort((a, b) => a.slot - b.slot);
}
