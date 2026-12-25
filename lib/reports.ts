import { notFound } from "next/navigation";
import audit from "../data/scoreboard.json";
export { audit };
const reportBySlug = new Map<string, (typeof audit.repos)[number]>();
for (const r of audit.repos) {
  const key = r.repo.toLowerCase();
  if (!reportBySlug.has(key)) reportBySlug.set(key, r);
}
export function reportParams() {
  return audit.repos.map((r) => {
    const [owner, name] = r.repo.toLowerCase().split("/");
    return { owner, name };
  });
}
export function findReport({ owner, name }: { owner: string; name: string }) {
  const repo = reportBySlug.get((owner + "/" + name).toLowerCase());
  if (!repo) notFound();
  return repo;
}
