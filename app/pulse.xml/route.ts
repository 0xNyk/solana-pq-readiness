import { pulse } from "../../lib/pulse";
import { origin, officialOrigin } from "../../lib/site";
export const dynamic = "force-static";
const xml = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export function GET() {
  const updated = new Date(
    Math.max(...Object.values(pulse.snapshots).map((d) => Date.parse(d))),
  ).toISOString();
  return new Response(
    `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<title>SolPQ Pulse</title>
<id>${officialOrigin}/pulse/</id>
<updated>${updated}</updated>
<author><name>SolPQ</name></author>
<link rel="self" href="${origin}/pulse.xml"/>
<link href="${origin}/pulse/"/>
${pulse.events
  .map(
    (e) => `<entry>
<id>${xml(e.id)}</id>
<title>${xml(e.title)}</title>
<updated>${e.at}</updated>
<category term="${e.category}"/>
<link href="${xml(origin + e.href)}"/>
${e.related ? `<link rel="related" href="${xml(new URL(e.related.href, origin).href)}"/>` : ""}
${e.mergeUrl ? `<link rel="related" href="${xml(e.mergeUrl)}"/>` : ""}
<summary>${xml(e.detail)}</summary>
</entry>`,
  )
  .join("\n")}
</feed>`,
    { headers: { "Content-Type": "application/atom+xml; charset=utf-8" } },
  );
}
