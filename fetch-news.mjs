// Récupère les titres des flux RSS publics et écrit data/news.json (aucune clé, aucun service payant)
import { writeFileSync, mkdirSync } from "node:fs";

const LM = "https://www.lemonde.fr";
const BBC = "https://feeds.bbci.co.uk/news";
const FEEDS = [
  { cat: "À la une", src: "Le Monde", url: LM + "/rss/une.xml" },
  { cat: "À la une", src: "BBC", url: BBC + "/rss.xml" },
  { cat: "France", src: "Le Monde", url: LM + "/politique/rss_full.xml" },
  { cat: "International", src: "Le Monde", url: LM + "/international/rss_full.xml" },
  { cat: "International", src: "BBC", url: BBC + "/world/rss.xml" },
  { cat: "International", src: "The Guardian", url: "https://www.theguardian.com/world/rss" },
  { cat: "Économie", src: "Le Monde", url: LM + "/economie/rss_full.xml" },
  { cat: "Économie", src: "BBC", url: BBC + "/business/rss.xml" },
  { cat: "Technologie", src: "Le Monde", url: LM + "/pixels/rss_full.xml" },
  { cat: "Technologie", src: "BBC", url: BBC + "/technology/rss.xml" },
  { cat: "Culture et société", src: "Le Monde", url: LM + "/societe/rss_full.xml" },
  { cat: "Culture et société", src: "Le Monde", url: LM + "/culture/rss_full.xml" },
  { cat: "Environnement et sciences", src: "Le Monde", url: LM + "/planete/rss_full.xml" },
  { cat: "Environnement et sciences", src: "Le Monde", url: LM + "/sciences/rss_full.xml" },
];
const PER_FEED = 8;

const decode = (s) =>
  s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
   .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
   .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
   .replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const clean = (s) =>
  decode(s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();

export function parseRss(xml) {
  const out = [];
  for (const m of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)) {
    const b = m[0];
    const get = (t) => {
      const r = b.match(new RegExp("<" + t + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + t + ">"));
      return r ? clean(r[1]) : "";
    };
    const d = new Date(get("pubDate") || get("dc:date"));
    const item = { title: get("title"), link: get("link"), date: isNaN(d) ? null : d.toISOString() };
    if (item.title && /^https?:\/\//.test(item.link)) out.push(item);
  }
  return out;
}

async function main() {
  const seen = new Set();
  const items = [];
  for (const f of FEEDS) {
    try {
      const res = await fetch(f.url, {
        headers: { "User-Agent": "TheWorldReview/1.0 (lecteur personnel)" },
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const list = parseRss(await res.text()).slice(0, PER_FEED);
      let n = 0;
      for (const it of list) {
        if (seen.has(it.link)) continue;
        seen.add(it.link);
        items.push({ cat: f.cat, src: f.src, ...it });
        n++;
      }
      console.log("OK  ", f.src, f.cat, n);
    } catch (e) {
      console.log("ÉCHEC", f.src, f.cat, f.url, String(e));
    }
  }
  if (!items.length) { console.error("Aucune actualité récupérée : fichier inchangé."); process.exit(1); }
  items.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  mkdirSync("data", { recursive: true });
  writeFileSync("data/news.json", JSON.stringify({ updated: new Date().toISOString(), items }, null, 1));
  console.log("Total :", items.length);
}
if (process.argv[1] && process.argv[1].endsWith("fetch-news.mjs")) main();
