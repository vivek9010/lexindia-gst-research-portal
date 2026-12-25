"use client";
import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, BookOpen, Search } from "lucide-react";
import { api } from "../lib/api";

type Entry = {
  kind: string; headline: string; title: string; snippet: string; url?: string;
  source: string; date: string; year: string; court: string; citation: string;
  sections: string[]; topics: string[]; score: number; doc_id?: string;
};
type Data = {
  query: string; total: number; shown: number; entries: Entry[];
  facets: { kinds: [string, number][]; courts: [string, number][]; years: [string, number][]; topics: [string, number][]; sections: [string, number][] };
  sources: string[]; note: string;
};

const examples = ["GST e-way bill penalty", "ITC refund SEZ", "Section 67 inspection", "GST input tax credit", "GSTAT appeal",
  '\"e-way bill\" penalty NOT detention', "ITC refund OR SEZ refund", "section:129 penalty", "court:Gujarat ITC", "year:2025 GST appeal"];

export default function Highlights() {
  const [query, setQuery] = useState("GST");
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [kind, setKind] = useState("");
  const [court, setCourt] = useState("");
  const [year, setYear] = useState("");
  const [topic, setTopic] = useState("");
  const [sort, setSort] = useState("date");
  const [reader, setReader] = useState<{title:string;court:string;date:string;citation:string;url:string;pages:number;sections:{name:string;paragraphs:string[]}[];note:string}|null>(null);
  const [reading, setReading] = useState(false);
  const [weekly, setWeekly] = useState<{issue:string;issue_no:string;total:number;sections:{name:string;entries:Entry[]}[];topic_roundup:[string,number][];note:string}|null>(null);

  const run = useCallback(async (q: string, f = { kind, court, year, topic, sort }) => {
    setBusy(true); setError("");
    try {
      const params = new URLSearchParams({ q, ...f });
      setData(await api<Data>(`/highlights?${params}`));
    } catch { setError("Internet search unavailable right now. Try again."); }
    finally { setBusy(false); }
  }, [kind, court, year, topic, sort]);

  useEffect(() => { void run("GST", { kind: "", court: "", year: "", topic: "", sort: "date" }); }, []); // eslint-disable-line

  function filter(patch: Partial<{ kind: string; court: string; year: string; topic: string; sort: string }>) {
    const next = { kind, court, year, topic, sort, ...patch };
    setKind(next.kind); setCourt(next.court); setYear(next.year); setTopic(next.topic); setSort(next.sort);
    void run(query, next);
  }

  async function openWeekly() {
    setBusy(true); setError("");
    try { setWeekly(await api("/highlights/weekly")); }
    catch { setError("Weekly issue unavailable right now."); }
    finally { setBusy(false); }
  }
  async function openReader(e: Entry) {
    setReading(true); setReader(null);
    try {
      const params = new URLSearchParams({ doc_id: e.doc_id || "", url: e.url || "" });
      setReader(await api(`/highlights/document?${params}`));
      window.scrollTo(0, document.body.scrollHeight);
    } catch { setError("Could not open this document in the portal. Use Open source."); }
    finally { setReading(false); }
  }
  const facetRow = (label: string, items: [string, number][], value: string,
                    onPick: (v: string) => void) => items.length > 0 && (
    <div className="facet-row"><span>{label}</span>
      {items.slice(0, 10).map(([name, n]) => (
        <button key={name} className={value === name ? "chip active" : "chip"}
          onClick={() => onPick(value === name ? "" : name)}>{name} · {n}</button>
      ))}
    </div>
  );

  return (
    <section className="book-library highlights">
      <div className="desk-section-label"><BookOpen size={15} /> HIGHLIGHTS · WHOLE INTERNET, BOOK STYLE</div>
      <h2>GST Highlights</h2>
      <p className="library-sub"><strong>Latest highlights</strong> load first, like Kanoon recent judgments. Search to narrow down.</p>
      <p className="library-sub">Advanced: <code>"exact phrase"</code> · <code>AND OR NOT</code> · <code>title: cite: court: section: topic: year: kind:</code></p>
      <p className="library-sub">
        Search judgments, laws, circulars, official updates and papers across the internet —
        presented like a law journal&apos;s Highlights page. Kanoon-style filters, no AI needed.
      </p>
      <form className="desk-search-form library-search" onSubmit={e => { e.preventDefault(); void run(query); }}>
        <Search size={20} />
        <input value={query} onChange={e => setQuery(e.target.value)} maxLength={200}
          placeholder='Search — "exact phrase", AND / OR / NOT, section:129, court:Gujarat, year:2025, cite:2021' aria-label="Search GST highlights" />
        <button disabled={busy} type="submit">{busy ? "Searching…" : "Search"}</button>
      </form>
      <div className="library-chips">
        <button className="chip active" onClick={() => void openWeekly()}>📰 Weekly Highlights Issue</button>
        {examples.map(x => <button key={x} className="chip" onClick={() => { setQuery(x); void run(x); }}>{x}</button>)}
        <button className={sort === "date" ? "chip active" : "chip"}
          onClick={() => filter({ sort: sort === "date" ? "relevance" : "date" })}>
          {sort === "date" ? "Sorted: latest first" : "Sort: latest first"}</button>
      </div>
      {error && <p className="library-message" role="alert">{error}</p>}
      {weekly && <article className="reader weekly-issue">
        <div className="desk-section-label">GST LAW HIGHLIGHTS · WEEKLY ISSUE {weekly.issue_no}</div>
        <h3>{weekly.issue}</h3>
        <p className="library-sub">{weekly.total} highlights this week · Topic roundup: {weekly.topic_roundup.map(([t,n]) => `${t} ${n}`).join(" · ")}</p>
        {weekly.sections.map(sec => sec.entries.length > 0 && <div key={sec.name} className="reader-section">
          <h4>{sec.name}</h4>
          {sec.entries.map((e,i) => <div className="highlight-line" key={i}>
            <span className="highlight-check">☑</span>
            <p className="highlight-headline">{e.headline}</p>
            <span className="highlight-dots" />
            <span className="highlight-ref">{e.kind}{e.year ? ` · ${e.year}` : ""}</span>
          </div>)}
        </div>)}
        <p className="library-sub">{weekly.note}</p>
        <button className="chip" onClick={() => setWeekly(null)}>Close issue</button>
      </article>}
      {busy && <p className="library-sub">Searching Kanoon, GST Council, PIB, news and papers…</p>}
      {data && !busy && <>
        <p className="library-sub">{data.shown} of {data.total} highlights for “{data.query}” · Sources: {data.sources.join(" · ")}</p>
        {facetRow("Type", data.facets.kinds, kind, v => filter({ kind: v }))}
        {facetRow("Court", data.facets.courts, court, v => filter({ court: v }))}
        {facetRow("Year", data.facets.years, year, v => filter({ year: v }))}
        {facetRow("Topic", data.facets.topics, topic, v => filter({ topic: v }))}
        <div className="highlights-list">
          {data.entries.map((e, i) => (
            <article className="highlight-entry" key={i}>
              <div className="highlight-line">
                <span className="highlight-check">☑</span>
                <p className="highlight-headline">{e.headline}</p>
                <span className="highlight-dots" />
                <span className="highlight-ref">{e.kind}{e.year ? ` · ${e.year}` : ""}</span>
              </div>
              <p className="highlight-title">{e.title}{e.citation ? ` — ${e.citation}` : ""}</p>
              {e.snippet && e.snippet !== e.headline && <p className="entry-snippet">{e.snippet}</p>}
              <div className="entry-tags">
                {e.sections.map(s => <span key={s} className="tag section">{s}</span>)}
                {e.court && <span className="tag court">{e.court}</span>}
                {e.topics.map(t => <span key={t} className="tag">{t}</span>)}
                <span className="tag">{e.source}</span>
              </div>
              <div className="highlight-actions">
                <button onClick={() => void openReader(e)}>Read in portal</button>
                {e.url && <a href={e.url} target="_blank" rel="noreferrer">Open source <ArrowUpRight size={13} /></a>}
                <button onClick={() => { setQuery(e.title); void run(e.title); }}>Cited / related search</button>
              </div>
            </article>
          ))}
          {data.entries.length === 0 && <p className="library-sub">No highlights matched. Try fewer filters or another keyword.</p>}
        </div>
        <p className="library-sub">{data.note}</p>
        {reading && <p className="library-sub">Opening document…</p>}
        {reader && <article className="reader">
          <div className="desk-section-label">DOCUMENT READER</div>
          <h3>{reader.title || "Document"}</h3>
          <p className="library-sub">{reader.court}{reader.date ? ` · ${reader.date}` : ""}{reader.citation ? ` · ${reader.citation}` : ""}{reader.pages ? ` · ${reader.pages} pages` : ""}</p>
          {reader.sections.map(sec => <div key={sec.name} className="reader-section">
            <h4>{sec.name}</h4>{sec.paragraphs.map((para, i) => <p key={i}>{para}</p>)}
          </div>)}
          {reader.sections.length === 0 && <p className="library-sub">No readable text returned for this source. Use Open source.</p>}
          <p className="library-sub">{reader.note}</p>
          <button className="chip" onClick={() => setReader(null)}>Close reader</button>
        </article>}
      </>}
    </section>
  );
}
