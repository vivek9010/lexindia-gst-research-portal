"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, BookOpen, CalendarDays, FileText, Landmark, Printer, Scale, Search, Sparkles } from "lucide-react";
import { api, post } from "../lib/api";
import Highlights from "./Highlights";

type Source = {
  id?:string; title:string; court?:string; date?:string; citations?:string[]; disposal?:string;
  url?:string; index_url?:string; highlight?:string; page?:number; attribution?:string;
};
type Section = {title:string; heading?:string; status?:string; text:string; url?:string;
  footnotes?:unknown[]; corresponds_to?:{citation?:string;url?:string}[]; cited_by?:{title?:string;html_url?:string}[]};
type Brief = {
  summary:string; history:string; issue:string; petitioner:string; respondent:string;
  decision:string; reasoning:string; application:string; precedents:string[];
};
type Result = {
  query:string; primary:Source|null; brief:Brief; ai_generated:boolean; basis:string;
  sections:Section[]; cases:Source[]; news:{title:string;url:string;domain:string;seen:string;kind?:string;description?:string}[];
  act:{title:string;status:string;enacted?:string;in_force_from?:string;url?:string;version?:string}|null;
  checked_at:string; coverage:string; news_status?:string; out_of_scope?:boolean;
  documents?:{title:string;kind:string;pages:{page?:number;text:string}[]}[];
};
type Publication = {title:string;authors:string;journal:string;doi:string;abstract:string;url:string};
function Publications({query}:{query:string}) {
  const [items,setItems]=useState<Publication[]>([]);
  const [status,setStatus]=useState("Searching publications…");
  useEffect(()=>{let active=true; setStatus("Searching publications…"); setItems([]);
    api<{items:Publication[];status:string}>("/publications",post({query})).then(data=>{if(active){setItems(data.items);setStatus(data.status);}}).catch(()=>{if(active)setStatus("Publication index unavailable. Try again later.");});
    return ()=>{active=false;};
  },[query]);
  if (!items.length) return null;
  return <div className="provisions"><h3>Research papers</h3>
    {items.map((p,i)=><details className="provision" key={p.doi||i} open={i===0}><summary>{p.title}</summary><p>{p.authors||"Author not supplied"} · {p.journal}</p><h4>Abstract</h4><p>{p.abstract||"The index does not provide an abstract for this paper."}</p>{p.doi&&<p className="source-note">DOI {p.doi}</p>}<Link url={p.url}>Publication record</Link></details>)}
  </div>;
}
const examples = ["CGST Act section 129", "GST input tax credit", "GST e-way bill penalty", "IGST place of supply", '"e-way bill" penalty NOT detention', "section:129 penalty", "court:Gujarat ITC"];
const safeLink = (url?:string) => url && /^https?:\/\//i.test(url) ? url : undefined;
const dateLabel = (d?:string) => d ? new Date(d).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}) : "";
function cleanProvision(text:string) {
  if (/^\s*\[\^\d+\]\s*\[/.test(text)) text = text.replace(/\](?=\s*(?:\(\d+\)|$))/, "");
  return text.replace(/\[\^\d+\]\s*\[(?=\s*\()/g, "").replace(/\[\^\d+\]/g, "").replace(/\\\./g, ".");
}
function noteText(note:unknown):string {
  if(typeof note === "string") return note.replace(/\\\./g, ".").replace(/\bSubs\./g, "Substituted").replace(/\bw\.e\.f\./gi, "with effect from");
  if(note && typeof note === "object" && "text" in note) return noteText((note as {text:unknown}).text);
  return "Amendment note unavailable.";
}
function LegalText({text}:{text:string}) {
  const paragraphs=cleanProvision(text).split(/\n+|(?<=\.)\s+(?=\(\d+[A-Z]?\)\s)/).map(p=>p.trim()).filter(Boolean);
  return <div className="legal-reader">{paragraphs.map((p,i)=><p key={i}>{p}</p>)}</div>;
}
function Link({url,children}:{url?:string;children:React.ReactNode}) {
  const href=safeLink(url);
  return href ? <a className="source-link" href={href} target="_blank" rel="noreferrer">{children}<ArrowUpRight size={14}/></a> : null;
}
function ResourceCard({url,title,description,kind}:{url?:string;title:string;description:string;kind:"Official source"|"External search"|"Research index"}) {
  const href=safeLink(url);
  const [expanded,setExpanded]=useState(false);
  const [sourceText,setSourceText]=useState("");
  const [sourceStatus,setSourceStatus]=useState("");
  const [fetching,setFetching]=useState(false);
  async function readSource(){
    if(expanded){setExpanded(false);return;}
    setExpanded(true);
    if(sourceText||sourceStatus)return;
    setFetching(true);
    try {const data=await api<{text:string;status:string}>("/source-text",post({url:href}));setSourceText(data.text);setSourceStatus(data.status);}
    catch {setSourceText("The portal could not retrieve this source text.");setSourceStatus("fetch failed");}
    finally {setFetching(false);}
  }
  return href ? <div className="resource-card">
    <span className={`resource-kind ${kind==="Official source"?"official":""}`}>{kind}</span>
    <strong>{title}<ArrowUpRight size={15}/></strong><span className="resource-description">{description}</span>
    <span className="resource-description"><b>Main point:</b> {title} is a repository or index for this type of legal material.</span>
    <span className="resource-description"><b>Why it matters:</b> use it to check GST rules, dates, amendments, or official records related to the search.</span>
    <button className="source-link" type="button" onClick={()=>void readSource()}>{expanded?"Hide source text":fetching?"Loading source…":"Read source text"}</button>
    {expanded&&<div className="brief-detail"><h3>{title} · {sourceStatus||"Retrieving source"}</h3>{fetching?<p>Loading readable source text…</p>:<p>{sourceText||"No readable source text returned."}</p>}{sourceStatus.includes("error")||sourceStatus==="timeout"||sourceStatus==="source denied request"?<p>Try the matching GST query in the research search; the result list can provide a directly indexed document instead of this repository homepage.</p>:null}<a className="source-link" href={href} target="_blank" rel="noreferrer">Source record <ArrowUpRight size={14}/></a></div>}
  </div> : null;
}
function Detail({label,text}:{label:string;text?:string}) {
  if (!text || text.startsWith("Not established")) return null;
  return <div className="brief-detail"><h3>{label}</h3><p>{text}</p></div>;
}
function RelatedCase({source,query,onResearch,loading}:{source:Source;query:string;onResearch:()=>void;loading:boolean}) {
  const excerpt=(source.highlight||"").replace(/<[^>]*>/g, " ").replace(/\s+/g," ").trim();
  const first=excerpt.match(/^.{20,200}?(?:[.!?](?:\s|$)|$)/)?.[0]?.trim() || excerpt.slice(0,180);
  const terms=query.toLowerCase().match(/[a-z0-9]+/g)?.filter(w=>w.length>2&&!['section','the','gst','act','case','about'].includes(w))||[];
  const matched=terms.filter(w=>excerpt.toLowerCase().includes(w));
  return <div className="reference-item case-card"><h3>{first||"Related GST judgment"}</h3>
    <p><b>Why it matches:</b> {matched.length?`The indexed passage mentions ${matched.join(", ")}, matching your search.`:"The source index returned this as a related record. Read the judgment to confirm the connection."}</p>
    <p><b>Case:</b> {source.title}</p><p>{source.court}{source.date&&` · ${dateLabel(source.date)}`}</p>
    {source.citations?.map(x=><p key={x}>{x}</p>)}
    {excerpt&&<details><summary>Indexed passage</summary><p>{excerpt}</p></details>}
    <Link url={source.url}>Open judgment</Link><button className="source-link" onClick={onResearch} disabled={loading}>Research this case <ArrowRight size={13}/></button>
  </div>;
}
export default function ResearchDesk() {
  const [query,setQuery] = useState("");
  const [result,setResult] = useState<Result|null>(null);
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState("");
  const [recent,setRecent] = useState<string[]>([]);
  const [activeCategory,setActiveCategory] = useState("laws");
  const input=useRef<HTMLInputElement>(null);
  useEffect(()=>{ try { setRecent(JSON.parse(localStorage.getItem("lexindia-recent") || "[]")); } catch {} },[]);
  async function search(value:string) {
    const q=value.trim();
    if (q.length<3 || loading) return;
    setQuery(q); setLoading(true); setError(""); setResult(null); setActiveCategory("laws");
    try {
      const data=await api<Result>("/live-research",post({query:q}));
      setResult(data);
      void api<{items:Result["news"];status:string}>("/live-updates",post({query:q}))
        .then(update=>setResult(current=>current?.query===q ? {...current,news:update.items,news_status:update.status} : current))
        .catch(()=>setResult(current=>current?.query===q ? {...current,news_status:"News index unavailable."} : current));
      const next=[q,...recent.filter(x=>x!==q)].slice(0,6);
      setRecent(next);
      try {localStorage.setItem("lexindia-recent",JSON.stringify(next));} catch {}
    } catch(e) { setError(e instanceof Error ? e.message : "Research could not be completed."); }
    finally {setLoading(false);}
  }
  function reset() {setResult(null);setQuery("");setError("");window.scrollTo(0,0);input.current?.focus();}
  const brief=result?.brief;
  const tabs=[
    {id:"laws",label:"Laws & Legislation"},
    {id:"courts",label:"Courts & Judgments"},
    {id:"government",label:"Government Notifications & Policies"},
    {id:"research",label:"Legal Research & Publications"},
    {id:"news",label:"Legal News & Latest Updates"},
  ];
  const google=(suffix:string)=>`https://www.google.com/search?q=${encodeURIComponent("GST "+result?.query+" "+suffix)}`;
  const officialNews=result?.news.filter(n=>/pib|gst council|cbic|government|egazette/i.test(n.domain+" "+(n.kind||"")))||[];
  const publicNews=result?.news.filter(n=>!officialNews.includes(n))||[];
  return <div className="desk">
    <header className="desk-header"><div className="desk-header-inner">
      <button className="desk-brand" onClick={reset}><span className="desk-mark"><Scale size={24}/></span><span>LexIndia<small>RESEARCH DESK</small></span></button>
      <div className="desk-header-meta"><span className="live-dot"/> GST legal research</div>
    </div></header>
    <main className="desk-main">
      <section className={`desk-search ${result?"compact":""}`}>
        {!result && <><div className="desk-kicker"><span/> LEGAL RESEARCH WORKSPACE</div>
          <h1>Find the law. Read the reasoning.</h1>
          <p>Search GST Acts, GST judgments, circulars, notifications and related research in one place.</p></>}
        {result && <div className="desk-kicker"><span/> RESEARCH SEARCH</div>}
        <form className="desk-search-form" onSubmit={e=>{e.preventDefault();void search(query);}}>
          <Search size={21}/><input ref={input} value={query} maxLength={200} minLength={3} required onChange={e=>setQuery(e.target.value)}
            placeholder='Search GST Act, section, case, circular — "exact phrase", AND/OR/NOT, section:129, court:Gujarat' aria-label="Search GST legal sources"/>
          <button disabled={loading} type="submit">{loading?"Researching…":"Research"} <ArrowRight size={17}/></button>
        </form>
        {!result && <div className="examples"><span>Try a search</span>{examples.map(x=><button key={x} disabled={loading} onClick={()=>void search(x)}>{x}</button>)}</div>}
        <p className="search-disclosure">GST-only search. Queries are sent to public legal and news indexes and Groq. Avoid confidential information.</p>
      </section>
      {error && <div className="desk-error" role="alert">{error} <button onClick={()=>void search(query)}>Retry</button></div>}
      {loading && <div className="desk-loading" role="status"><span className="loading-ring"/> Retrieving sources and preparing your brief…</div>}
      {!result && !loading && <section className="desk-intro">
        <div className="desk-section-label">WHAT YOU GET</div>
        <div className="intro-grid">
          <article><Landmark size={23}/><h2>Law and context</h2><p>Relevant provisions, enactment details and links to the underlying text.</p></article>
          <article><Scale size={23}/><h2>Judgment analysis</h2><p>Facts, questions, parties’ arguments, findings and the decision.</p></article>
          <article><BookOpen size={23}/><h2>Related material</h2><p>Cited decisions, recent coverage and official places to check updates.</p></article>
        </div>
        <Highlights onResearch={(q)=>void search(q)}/>
        {recent.length>0 && <div className="recent-searches"><div className="desk-section-label">RECENT SEARCHES</div>{recent.map(x=><button key={x} onClick={()=>void search(x)}>{x} <ArrowRight size={14}/></button>)}</div>}
      </section>}
      {result && <article className="brief-sheet">
        <div className="brief-toolbar"><span className="desk-section-label"><FileText size={15}/> RESEARCH BRIEF</span>
          <button className="print-button" onClick={()=>window.print()}><Printer size={16}/> Print / PDF</button></div>
        {result.out_of_scope ? <div className="gst-scope-message"><span className="resource-kind">GST only</span><h1>This result needs a GST keyword</h1><p>{brief?.summary}</p><p>Try a GST Act or rule, CGST/SGST/IGST section, GSTAT case, e-way bill, input tax credit, GSTR form, reverse charge or place of supply.</p><button className="print-button" onClick={()=>void search("CGST Act section 129")}>Try a GST search <ArrowRight size={15}/></button></div> : <>
        <nav className="category-nav" role="tablist" aria-label="GST research categories">{tabs.map((tab,i)=><button key={tab.id} id={`research-tab-${tab.id}`} role="tab" aria-selected={activeCategory===tab.id} aria-controls="research-category-panel" tabIndex={activeCategory===tab.id?0:-1} className={activeCategory===tab.id?"active":""} onClick={()=>setActiveCategory(tab.id)}><span>0{i+1}</span>{tab.label}</button>)}</nav>
        <div className="category-content" id="research-category-panel" role="tabpanel" aria-labelledby={`research-tab-${activeCategory}`}>
          {activeCategory==="laws" && <section className="category-panel"><div className="category-title"><Landmark/><div><h2>Laws &amp; Legislation</h2><p>Official legislation, provisions, commencement and amendment material returned by the connected indexes.</p></div></div><Highlights query={result.query} fixedKind="Law" onResearch={(q)=>void search(q)}/>
            {result.act && <div className="act-history"><h3>{result.act.title}</h3><div className="brief-metadata">{result.act.enacted&&<span>Enacted {dateLabel(result.act.enacted)}</span>}{result.act.in_force_from&&<span>Commencement {dateLabel(result.act.in_force_from)}</span>}{result.act.status&&<span>{result.act.status.replaceAll("_"," ")}</span>}</div>{result.act.version&&<p className="muted small">{result.act.version}</p>}<Link url={result.act.url}>Open indexed Act record</Link></div>}
            {brief?.summary&&<div className="case-analysis"><div className="ai-note"><Sparkles size={14}/>{result.ai_generated?"Detailed plain-language guide grounded in retrieved GST text":"Provision overview"}</div><Detail label="In simple words" text={brief.summary}/><Detail label="Background and purpose" text={brief.history}/><Detail label="When this provision applies" text={brief.issue}/><Detail label="Important conditions, safeguards and exceptions" text={brief.reasoning}/><Detail label="Practical effect and example" text={brief.application}/></div>}
            {result.sections.length>0 ? <div className="provisions"><h3>Matching provisions ({result.sections.length})</h3>{result.sections.map((s,i)=><div className="provision" key={i}><strong>{s.title}</strong>{s.heading&&<p>{s.heading}</p>}{s.text&&<details open={result.sections.length===1}><summary>Provision text</summary><LegalText text={s.text}/></details>}{s.footnotes?.length ? <details><summary>Amendment / footnote record</summary>{s.footnotes?.map((n,j)=><p key={j}>{noteText(n)}</p>)}</details>:null}{s.corresponds_to?.map((c,j)=><div key={j}><Link url={c.url}>Related provision · {c.citation||"Open"}</Link></div>)}<Link url={s.url}>Open source record</Link></div>)}</div> : <div className="brief-empty"><h3>No indexed provision matched this search</h3><p>Use these official repositories to check central and state bare Acts, rules, regulations, ordinances, amendments and repeals.</p><div className="fallback-links"><Link url="https://indiacode.gov.in/">India Code · Central Acts</Link><Link url="https://egazette.gov.in/">eGazette of India · notified laws</Link><Link url={google("site:indiacode.gov.in state act rules amendment")}>Search indexed State Acts and rules</Link></div></div>}
            <p className="source-note">Source scope: indexed Central Acts and provisions. State legislation, historical versions and amendment status may be incomplete. Confirm the applicable official Gazette text.</p>
          </section>}
          {activeCategory==="courts" && <section className="category-panel"><div className="category-title"><Scale/><div><h2>Courts &amp; Judgments</h2><p>Indexed judgments, orders, precedents and the available case analysis.</p></div></div><Highlights query={result.query} fixedKind="Judgment" onResearch={(q)=>void search(q)}/>
            {result.primary&&result.primary.court&&result.primary.court!=="Central legislation"&&<div className="primary-case"><div className="brief-badges"><span>{result.primary.court}</span><span>{result.basis}</span></div><h3>{brief?.issue || brief?.summary || result.primary.highlight || result.primary.title}</h3><p className="muted">{result.primary.title}</p><div className="brief-metadata">{result.primary.date&&<span>{dateLabel(result.primary.date)}</span>}{result.primary.citations?.map(c=><span key={c}>{c}</span>)}{result.primary.disposal&&<span>{result.primary.disposal}</span>}</div><Link url={result.primary.url}>Open judgment source</Link>{result.primary.attribution&&<p className="source-note">{result.primary.attribution}</p>}</div>}
            {result.documents?.length ? <div className="provisions"><h3>Retrieved judgment text</h3>{result.documents.map((doc,i)=><details key={i} open><summary>{doc.title} · {doc.pages.length} retrieved pages</summary>{doc.pages.map((page,j)=><div className="brief-detail" key={j}><h4>Page {page.page ?? j+1}</h4><p>{page.text}</p></div>)}</details>)}</div> : null}\n            {brief?.summary&&<div className="case-analysis"><div className="ai-note"><Sparkles size={14}/>{result.ai_generated?"AI summary grounded in retrieved source text":"Summary from indexed or supplied source"}</div><Detail label="Main point" text={brief.summary}/><Detail label="Facts and procedural history" text={brief.history}/><Detail label="Question of law" text={brief.issue}/><div className="argument-grid"><Detail label="Appellant / petitioner arguments" text={brief.petitioner}/><Detail label="Respondent arguments" text={brief.respondent}/></div><Detail label="Decision" text={brief.decision}/><Detail label="Court’s reasoning" text={brief.reasoning}/><Detail label="How this may apply to your search" text={brief.application}/></div>}
            {brief?.precedents?.length ? <div className="reference-block"><h3>Cited precedents</h3>{brief.precedents?.map(c=><div className="reference-item" key={c}><strong>{c}</strong><Link url={`https://indiankanoon.org/search/?formInput=${encodeURIComponent(c.split(" — ")[0])}`}>Search case text</Link></div>)}</div>:null}
            {result.cases.length>0?<div className="provisions"><h3>Related decisions and citing cases</h3>{result.cases.map((c,i)=><RelatedCase key={c.id||i} source={c} query={result.query} loading={loading} onResearch={()=>void search(c.title)}/>)}</div>:<p className="muted">No related decisions were returned for this query. Search court records directly below.</p>}
            <div className="fallback-links"><Link url="https://verdictfinder.sci.gov.in/elk_frontend/index.php">Supreme Court of India · judgments and orders</Link><Link url="https://judgments.ecourts.gov.in/pdfsearch/">eCourts · High Court judgments and orders</Link><Link url="https://scr.sci.gov.in/scrsearch/">Supreme Court Reports · official search</Link><Link url="https://indiankanoon.org/">Indian Kanoon · secondary search index</Link><Link url={google("tribunal judgment order")}>Search tribunal judgments and orders</Link></div>
          </section>}
          {activeCategory==="government" && <section className="category-panel"><div className="category-title"><FileText/><div><h2>Government Notifications &amp; Policies</h2><p>Official notices, circulars, gazettes, departmental directions, schemes and treaties relevant to your search.</p></div></div><Highlights query={result.query} fixedKind="Circular" onResearch={(q)=>void search(q)}/>
            {brief?.summary&&<div className="case-analysis"><div className="ai-note"><Sparkles size={14}/>{result.ai_generated?"AI analysis of retrieved GST sources":"GST context from available indexed sources"}</div><Detail label="What the search is about" text={brief.summary}/><Detail label="Relevant legal background" text={brief.history}/><Detail label="Why this government update matters" text={brief.reasoning}/><Detail label="Practical effect for this GST issue" text={brief.application}/></div>}
            {officialNews.length>0?<div className="provisions"><h3>Matched official updates · {officialNews.length}</h3>{officialNews.map((n,i)=><div className="reference-item" key={i}><strong>{n.title}</strong><p>{n.domain} · {n.kind||"Official update"}{n.seen?` · ${n.seen}`:""}</p><p>Related to GST search “{result.query}”. Check the record number, effective date and amended provisions before applying it.</p><Link url={n.url}>View source record</Link></div>)}</div>:<div className="brief-empty"><h3>No matching official update was retrieved</h3><p>The connected official indexes returned no matching record for “{result.query}”. The overview above uses available retrieved law and judgment sources.</p></div>}
            <div className="resource-grid">
              <ResourceCard kind="Official source" url="https://egazette.gov.in/" title="eGazette of India" description="Search the official Gazette for Central Government notifications, rules, appointments and statutory publications."/>
              <ResourceCard kind="Official source" url="https://taxinformation.cbic.gov.in/" title="CBIC Tax Information Portal" description="Official indirect tax Acts, rules, forms, notifications, circulars, instructions and orders."/>
              <ResourceCard kind="Official source" url="https://gstcouncil.gov.in/cgst-circulars" title="GST Council circular register" description="Browse published CGST circulars and their PDF records by circular number and subject."/>
              <ResourceCard kind="Official source" url="https://pib.gov.in/" title="Press Information Bureau" description="Government of India press releases and department announcements. Releases are not legislation."/>
              <ResourceCard kind="Official source" url="https://www.mea.gov.in/treaty.htm" title="MEA Indian Treaties Database" description="Treaties, agreements and memoranda entered into by India, maintained by the Ministry of External Affairs."/>
              <ResourceCard kind="External search" url={google("site:gov.in government order policy scheme circular") } title="Search government orders and policies" description="Searches public government domains for keyword matches. Open and verify each issuing department’s record."/>
            </div>
          </section>}
          {activeCategory==="research" && <section className="category-panel"><div className="category-title"><BookOpen/><div><h2>Legal Research &amp; Publications</h2><p>Research papers, commentary, articles, books, forms and practitioner material.</p></div></div><Highlights query={result.query} fixedKind="Research paper" onResearch={(q)=>void search(q)}/>
            <Publications query={result.sections[0]?.heading ? `${result.query} ${result.sections[0].heading}` : result.query}/>
            {brief?.summary&&<div className="case-analysis"><div className="ai-note"><Sparkles size={14}/> {result.ai_generated?"AI explanation":"Source overview"}</div><Detail label="Main point" text={brief.summary}/><Detail label="Background" text={brief.history}/><Detail label="When it applies" text={brief.issue}/><Detail label="Important conditions" text={brief.reasoning}/><Detail label="Practical effect" text={brief.application}/></div>}
            {result.sections.length>0&&<div className="provisions"><h3>Related legal provisions</h3>{result.sections.map((s,i)=><details className="provision" key={i} open><summary>{s.title}{s.heading?` · ${s.heading}`:""}</summary><LegalText text={s.text}/>{s.footnotes?.map((f,j)=><p key={j}>{noteText(f)}</p>)}</details>)}</div>}
            {result.cases.length>0&&<div className="provisions"><h3>Related case material</h3>{result.cases.map((c,i)=><RelatedCase key={c.id||i} source={c} query={result.query} loading={loading} onResearch={()=>void search(c.title)}/>)}</div>}
          </section>}
          {activeCategory==="news" && <section className="category-panel"><div className="category-title"><CalendarDays/><div><h2>Legal News &amp; Latest Updates</h2><p>Recent reporting and developments indexed for this keyword. News is separate from primary legal authority.</p></div></div><Highlights query={result.query} fixedKind="News" onResearch={(q)=>void search(q)}/>
            <div className="resource-grid">
              <ResourceCard kind="Official source" url="https://pib.gov.in/" title="Government announcements · PIB" description="Official Government of India press releases and ministry announcements. Releases provide context for GST policy changes."/>
              <ResourceCard kind="Official source" url="https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx" title="RBI press releases" description="Official Reserve Bank announcements, circulars and regulatory communications relevant to banking and payments."/>
            </div>
            {officialNews.length>0&&<div className="provisions"><h3>Matching official updates</h3>{officialNews.map((n,i)=><div className="reference-item" key={i}><span className="resource-kind official">Official source</span><h3>{n.title}</h3><p>{n.domain}{n.seen?` · ${n.seen}`:""}</p>{n.description&&<p>{n.description}</p>}<Link url={n.url}>Source record</Link></div>)}</div>}
            {publicNews.length>0&&<div className="provisions"><h3>Recent indexed news</h3>{publicNews.map((n,i)=><div className="reference-item" key={i}><h3>{n.title}</h3><p>{n.domain}{n.seen?` · ${n.seen}`:""}</p>{n.description&&<p>{n.description}</p>}<Link url={n.url}>Source record</Link></div>)}</div>}

          </section>}
          {!result.primary&&<p className="source-note">No indexed primary source matched. This category still provides direct repository searches so you can continue research.</p>}
        </div>
        </>}
        <footer className="brief-footer"><strong>Research scope</strong> · {result.coverage} Checked {dateLabel(result.checked_at)}. AI summaries require verification against the original source. Legal information only.</footer>
      </article>}
      <div className="desk-footer">LexIndia Research Desk <span>·</span> Source-linked legal information</div>
    </main>
  </div>;
}
