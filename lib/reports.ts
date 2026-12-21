import { notFound } from "next/navigation";
import audit from "../data/scoreboard.json";
export { audit };
export function reportParams() {
  return audit.repos.map((r) => {
    const [owner, name] = r.repo.toLowerCase().split("/");
    return { owner, name };
  });
}
export function findReport({ owner, name }: { owner: string; name: string }) {
  const repo = audit.repos.find(
    (r) => r.repo.toLowerCase() === owner + "/" + name,
  );
  if (!repo) notFound();
  return repo;
}
