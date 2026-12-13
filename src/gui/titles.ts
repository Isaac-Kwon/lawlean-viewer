import { unitLabel } from "../data/uid";
import { parseRoute } from "../lib/router.svelte";

/** Tab and window title of a hash route; `titles` maps law uids to law names. */
export function tabTitle(hash: string, titles: Map<string, string>, tr: (s: string) => string = (s) => s): string {
  const r = parseRoute(hash);
  const name = (law: string) => titles.get(law) ?? law;
  switch (r.view) {
    case "home": return tr("Laws");
    case "law": return name(r.law);
    case "unit": return `${name(r.uid.split(".")[0]!)} ${unitLabel(r.uid)}`;
    case "words": return r.word ? `${tr("Word")}: ${r.word}` : tr("Words");
    case "jobs": return tr("Jobs");
    case "search": return r.q ? `${tr("Search")}: ${r.q}` : tr("Search");
    case "conflict": return `${tr("Conflict")} ${r.id}`;
    case "pair": return `${name(r.a.split(".")[0]!)} ~ ${name(r.b.split(".")[0]!)}`;
    case "stats": return tr("Statistics");
    case "precedents": return r.id ? `${tr("Decision")} ${r.id}` : tr("Decisions");
    case "analysis": return r.arg ? `${tr("Analysis")}: ${r.arg}` : tr("Analysis");
  }
}
