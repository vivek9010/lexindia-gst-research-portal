"use client";
import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, BookMarked, BookOpen, Bookmark, Check, ChevronRight, CircleHelp, ClipboardList, Clock3, FileCheck2, FileDown, FileSearch, FileText, FolderClock, Landmark, LayoutDashboard, Library, Menu, Plus, Scale, Search, ShieldCheck, Sparkles, Trash2, Upload, X } from "lucide-react";
import { api, apiBase, post, type Fact, type LegalDocument, type Research } from "../lib/api";
import { ResearchArt } from "./ResearchArt";

type View = "home" | "new" | "review" | "results" | "history" | "saved" | "library" | "document" | "report" | "dashboard";
const example = "I purchased a truck with a 150,000 KM warranty. At 50,000 KM, the engine stopped working. The authorised service centre refused to repair it, saying the engine warranty only covers 40,000 KM.";
const notice = "Research results use a limited sample legal document collection. They do not represent a complete search of Indian legal sources or legal advice.";
const states = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Andaman and Nicobar Islands","Chandigarh","Delhi","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry","Dadra and Nagar Haveli and Daman and Diu"];
const nav = [
  {id:"home", label:"Overview", icon:LayoutDashboard},
  {id:"dashboard", label:"Dashboard", icon:LayoutDashboard},
  {id:"new", label:"New research", icon:FileSearch},
  {id:"history", label:"Research history", icon:FolderClock},
  {id:"saved", label:"Saved documents", icon:Bookmark},
  {id:"library", label:"Legal library", icon:Library}
] as const;
const steps = [
  {icon:FileText, title:"Describe your situation", text:"Tell us what happened in your own words. No legal terminology needed."},
  {icon:Search, title:"Explore relevant laws", text:"Review key facts and discover provisions from the sample legal collection."},
  {icon:BookOpen, title:"Review your research", text:"Read source-linked documents, understand relevance and save your report."}
];
function date(value: string) { return new Date(value).toLocaleDateString("en-IN", {day:"numeric",month:"short",year:"numeric"}); }
function titleFor(view: View) {
  return ({home:"Overview",new:"New research",review:"Review facts",results:"Research results",history:"Research history",saved:"Saved documents",library:"Legal library",document:"Document details",report:"Research report",dashboard:"Dashboard"})[view];
}

export default function Portal() {
  const [view,setView] = useState<View>("home");
  const [mobile,setMobile] = useState(false);
  const [description,setDescription] = useState("");
  const [state,setState] = useState("");
  const [city,setCity] = useState("");
  const [category,setCategory] = useState("");
  const [current,setCurrent] = useState<Research|null>(null);
  const [facts,setFacts] = useState<Fact[]>([]);
  const [answers,setAnswers] = useState<Record<string,string>>({});
  const [items,setItems] = useState<Research[]>([]);
  const [docs,setDocs] = useState<LegalDocument[]>([]);
  const [saved,setSaved] = useState<LegalDocument[]>([]);
  const [selected,setSelected] = useState<LegalDocument|null>(null);
  const [error,setError] = useState("");
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const [aiAvailable,setAiAvailable] = useState(false);
  const [connection,setConnection] = useState<"connecting"|"online"|"offline">("connecting");
  const [useAI,setUseAI] = useState(false);
  const [filter,setFilter] = useState("");
  const [step,setStep] = useState(0);
  const [backView,setBackView] = useState<View>("results");
  const go = useCallback((v: View) => { setView(v); setMobile(false); setError(""); setMessage(""); setFilter(""); window.scrollTo(0,0); },[]);
  const refresh = useCallback(async () => {
    const [r,d,s] = await Promise.all([api<Research[]>("/research"),api<LegalDocument[]>("/legal-documents"),api<LegalDocument[]>("/saved-documents")]);
    setItems(r); setDocs(d); setSaved(s);
  },[]);
  const connect = useCallback(async()=>{
    setConnection("connecting");
    try {
      const h = await api<{external_ai_available:boolean}>("/health");
      setAiAvailable(h.external_ai_available); setConnection("online"); await refresh();
    } catch { setConnection("offline"); }
  },[refresh]);
  useEffect(()=>{ void connect(); },[connect]);
  async function run(fn:()=>Promise<void>) {
    setBusy(true); setError(""); setMessage("");
    try { await fn(); } catch(e) { setError(e instanceof Error ? e.message : "Something went wrong."); } finally { setBusy(false); }
  }
  function start(sample=false) { setDescription(sample ? example : ""); setState(""); setCity(""); setCategory(sample ? "Consumer" : ""); setUseAI(false); go("new"); }
  async function submit() {
    await run(async()=>{
      const r = await api<Research>("/research",post({description,state,city,category,use_external_ai:useAI}));
      setCurrent(r); setFacts(r.facts); setAnswers({}); go("review"); await refresh();
    });
  }
  async function research() {
    if (!current) return;
    await run(async()=>{
      go("results"); setStep(0);
      const timer = window.setInterval(()=>setStep(s=>Math.min(s+1,4)),350);
      try {
        const r = await api<Research>(`/research/${current.id}/analyse`,post({facts,answers}));
        setCurrent(r); await refresh();
      } catch(e) { go("review"); throw e; } finally { window.clearInterval(timer); }
    });
  }
  function openResearch(r: Research) { setCurrent(r); setFacts(r.facts); setAnswers(r.answers); go(r.status==="complete" ? "results":"review"); }
  function openDoc(d:LegalDocument) { setBackView(view); setSelected(d); go("document"); }
  async function toggleSave(d:LegalDocument) {
    await run(async()=>{
      const exists = saved.some(s=>s.id===d.id);
      if (exists) await api(`/saved-documents/${d.id}`,{method:"DELETE"});
      else await api("/saved-documents",post({document_id:d.id}));
      await refresh(); setMessage(exists ? "Document removed from saved items." : "Document saved.");
    });
  }
  async function removeResearch(id:string) {
    if (!window.confirm("Delete this research session?")) return;
    await run(async()=>{ await api(`/research/${id}`,{method:"DELETE"}); await refresh(); setMessage("Research deleted."); });
  }
  async function upload(file:File) {
    await run(async()=>{
      if (file.size>5000000) throw new Error("PDF must be under 5 MB.");
      const result = await api<{text:string}>("/documents/upload",{method:"POST",body:file});
      if (!result.text.trim()) throw new Error("No selectable text found in this PDF.");
      setDescription(d=>(d+"\n\n"+result.text).slice(0,12000)); setMessage("PDF text added to your description. Review it before continuing.");
    });
  }
  function copyReport() {
    if (!current) return;
    const report = ["LEGAL RESEARCH REPORT — DEMO",current.description,"Reported facts",...current.facts.map(f=>f.label+": "+f.value),"Potentially relevant documents",...current.results.map(d=>`${d.title}, ${d.section}\n${d.passage}\n${d.reason}\n${d.source}`),notice].join("\n\n");
    void run(async()=>{await navigator.clipboard.writeText(report); setMessage("Report copied.");});
  }
  function showHow() {
    if (view!=="home") { go("home"); window.setTimeout(()=>document.getElementById("how-it-works")?.scrollIntoView({behavior:"smooth"}),100); }
    else document.getElementById("how-it-works")?.scrollIntoView({behavior:"smooth"});
  }
  const isSaved = (id:string)=>saved.some(d=>d.id===id);
  const docCard = (d:LegalDocument) => <article className="document-card" key={d.id}>
    <div className="doc-top"><span className="doc-icon"><FileText size={21}/></span><span className="pill">{d.type}</span><button className="icon-button push" aria-label={isSaved(d.id)?"Remove saved document":"Save document"} onClick={()=>toggleSave(d)}><Bookmark size={19} fill={isSaved(d.id)?"currentColor":"none"}/></button></div>
    <button className="doc-title" onClick={()=>openDoc(d)}>{d.title}</button>
    <div className="muted small">{d.section} · {d.authority} · {d.year}</div>
    <div className="passage">{d.passage}</div>
    <p className="small"><strong>Why it may matter</strong> · {d.reason}</p>
    <div className="doc-bottom"><span className="source-label"><FileCheck2 size={15}/> Official source · paraphrased</span><button className="text-button" onClick={()=>openDoc(d)}>View details <ArrowRight size={15}/></button></div>
  </article>;
  const historyList = (list:Research[]) => list.length ? <div className="stack">{list.map(r=><article className="list-card" key={r.id}>
    <span className="doc-icon"><FileText size={20}/></span><div className="grow"><strong>{r.description.slice(0,90)}{r.description.length>90?"…":""}</strong><div className="muted small">{date(r.created_at)} · {r.status==="complete"?"Complete":"Review pending"}</div></div>
    <button className="text-button" onClick={()=>openResearch(r)}>Open <ArrowRight size={15}/></button>
    <button className="icon-button" aria-label="Delete research" onClick={()=>removeResearch(r.id)}><Trash2 size={17}/></button>
  </article>)}</div> : <div className="empty"><FolderClock size={28}/><h3>No research yet</h3><p>Your research sessions will appear here.</p><button className="primary" onClick={()=>start()}><Plus size={17}/> Start research</button></div>;

  return <div className="app-shell">
    {mobile && <button className="scrim" aria-label="Close navigation" onClick={()=>setMobile(false)}/>}
    <aside className={`sidebar ${mobile?"mobile-open":""}`}>
      <button className="brand" onClick={()=>go("home")}><span className="brand-mark"><Scale size={25}/></span><span>LexIndia<small>RESEARCH PORTAL</small></span></button>
      <div className="side-label">WORKSPACE</div>
      <nav>{nav.map(n=><button key={n.id} className={`nav-item ${view===n.id?"active":""}`} onClick={()=>n.id==="new"?start():go(n.id)}><n.icon size={19}/>{n.label}{view===n.id && <ChevronRight size={15} className="nav-arrow"/>}</button>)}</nav>
      <div className="side-divider"/>
      <button className="nav-item" onClick={showHow}><CircleHelp size={19}/> How it works</button>
      <div className="side-bottom"><div className="side-note"><ShieldCheck size={19}/><div><strong>Local demo workspace</strong><span>Sample collection enabled</span></div></div></div>
    </aside>
    <div className="main-area">
      <header className="topbar"><button className="icon-button menu-button" aria-label="Open navigation" onClick={()=>setMobile(true)}><Menu size={21}/></button>
        <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={15}/><strong>{titleFor(view)}</strong></div>
        <button className="profile" onClick={()=>go("dashboard")}><span className="avatar">D</span><span>Demo workspace</span></button>
      </header>
      <main className="content">
        {connection==="offline" && <div className="alert error" role="alert">The local API is unavailable. Start the portal with Start Portal.cmd, then <button className="text-button" onClick={()=>void connect()}>retry connection</button>.</div>}
        {error && <div className="alert error" role="alert">{error}</div>}
        {message && <div className="alert" role="status"><Check size={16}/>{message}</div>}
        {view==="home" && <>
          <section className="hero">
            <div className="hero-copy"><div className="eyebrow"><span className="dot"/> INDIA LEGAL RESEARCH</div>
              <h1>Understand Your Legal Situation. Discover the Laws That Matter.</h1>
              <p>Describe your real-life problem and explore potentially relevant Indian laws, judgments and legal documents with AI-assisted research.</p>
              <div className="actions"><button className="primary" onClick={()=>start()}>Start Legal Research <ArrowRight size={18}/></button><button className="secondary" onClick={showHow}>Explore How It Works <ArrowDown size={16}/></button></div>
            </div>
            <div className="hero-art"><ResearchArt/><span className="art-caption"><Landmark size={14}/> Document-first research</span></div>
          </section>
          <div className="demo-banner"><span className="demo-tag">DEMO VERSION</span><span>{notice}</span></div>
          <section id="how-it-works" className="section">
            <div className="section-heading"><div><div className="overline">THE RESEARCH PROCESS</div><h2>How it works</h2></div><span className="section-meta">Three simple steps</span></div>
            <div className="steps">{steps.map((s,i)=><article className="step-card" key={s.title}><div className="step-top"><span className="step-icon"><s.icon size={23}/></span><span className="step-number">0{i+1}</span></div><h3>{s.title}</h3><p>{s.text}</p></article>)}</div>
          </section>
          <section className="section"><div className="section-heading"><div><div className="overline">TRY AN EXAMPLE</div><h2>Explore a sample scenario</h2></div></div>
            <article className="example-card"><span className="step-icon"><ClipboardList size={23}/></span><div className="grow"><div className="pill">Consumer dispute</div><h3>Truck engine warranty dispute</h3><p>A warranty claim is refused after an engine failure. Explore the facts and relevant provisions.</p></div><button className="secondary" onClick={()=>start(true)}>Try example <ArrowRight size={16}/></button></article>
          </section>
          <section className="section"><div className="section-heading"><div><div className="overline">RESEARCH COVERAGE</div><h2>Explore legal topics</h2></div></div><div className="topic-list">{["Defective goods","Deficiency in service","Consumer eligibility","Contractual remedies"].map(t=><button className="topic" key={t} onClick={()=>{go("library");setFilter(t);}}>{t}<ArrowRight size={14}/></button>)}</div></section>
        </>}
        {view==="dashboard" && <><PageHeading eyebrow="WORKSPACE" title="Welcome to your dashboard" text="Continue your local research or start a new session."/><div className="actions"><button className="primary" onClick={()=>start()}><Plus size={17}/> Start New Research</button><button className="secondary" onClick={()=>go("saved")}><BookMarked size={17}/> Saved documents ({saved.length})</button></div><section className="section"><h2>Recent research</h2>{historyList(items.slice(0,5))}</section><button className="text-button" onClick={()=>start(true)}>Try the truck warranty example <ArrowRight size={16}/></button></>}
        {view==="new" && <>
          <PageHeading eyebrow="NEW RESEARCH" title="Describe Your Legal Problem" text="Explain what happened in your own words. You do not need to know the relevant laws or legal sections."/>
          <form className="form-panel" onSubmit={e=>{e.preventDefault();void submit();}}>
            <div className="panel-head"><h3>Your situation</h3><button type="button" className="text-button" onClick={()=>setDescription(example)}>Use example <ArrowRight size={15}/></button></div>
            <label htmlFor="description">Problem description</label><textarea id="description" required minLength={20} maxLength={12000} rows={8} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Explain what happened in your own words. You do not need to know the relevant laws or legal sections."/>
            <div className="field-hint">Avoid sharing unnecessary personal information. <span>{description.length}/12000</span></div>
            <div className="fields"><div><label htmlFor="state">State / territory</label><select id="state" value={state} onChange={e=>setState(e.target.value)}><option value="">Select state</option>{states.map(s=><option key={s}>{s}</option>)}</select></div>
              <div><label htmlFor="city">City <span className="muted">optional</span></label><input id="city" value={city} onChange={e=>setCity(e.target.value)} placeholder="Enter city"/></div>
              <div><label htmlFor="category">Category <span className="muted">optional</span></label><select id="category" value={category} onChange={e=>setCategory(e.target.value)}><option value="">Select category</option>{["Consumer","Contract","Other"].map(c=><option key={c}>{c}</option>)}</select></div></div>
            <label className="upload"><Upload size={17}/> Add text from PDF <input type="file" accept=".pdf,application/pdf" onChange={e=>{const f=e.target.files?.[0];if(f) void upload(f);e.target.value="";}}/></label>
            {aiAvailable && <label className="ai-consent"><input type="checkbox" checked={useAI} onChange={e=>setUseAI(e.target.checked)}/> Send this description to Groq for AI fact extraction. API charges may apply.</label>}
            <div className="form-footer"><span className="muted small">Local demo · PDF up to 5 MB</span><button className="primary" disabled={busy} type="submit">{busy?"Analysing…":"Analyse My Situation"} <ArrowRight size={17}/></button></div>
          </form>
        </>}
        {view==="review" && current && <>
          <PageHeading eyebrow="FACT REVIEW" title="Review your situation" text="Review and edit the reported facts before researching. They have not been independently verified."/>
          <div className="form-panel"><div className="panel-head"><h3>Reported facts</h3><span className="pill">{current.provider}</span></div>
            {facts.map((f,i)=><div className="fact-row" key={i}><input aria-label={`Fact ${i+1} label`} value={f.label} onChange={e=>setFacts(v=>v.map((x,j)=>j===i?{...x,label:e.target.value}:x))}/><textarea aria-label={`Fact ${i+1} value`} rows={2} value={f.value} onChange={e=>setFacts(v=>v.map((x,j)=>j===i?{...x,value:e.target.value}:x))}/></div>)}
            <button className="text-button" onClick={()=>setFacts(v=>[...v,{label:"Additional fact",value:""}])}><Plus size={16}/> Add fact</button>
            <div className="topic-list">{current.topics.map(t=><span className="pill" key={t}>{t}</span>)}</div><p className="muted small">Suggested topics are based on keyword matches. Missing information: {current.missing.join("; ")}.</p>
            <hr/><h3>Follow-up questions</h3><p className="muted">All answers are optional. Include only information relevant to your situation.</p>
            {["Manufacturer or seller","Purchase date","Written warranty or agreement","Written reason for refusal"].map(q=><div className="question" key={q}><label>{q}</label><input value={answers[q]||""} onChange={e=>setAnswers(a=>({...a,[q]:e.target.value}))} placeholder="Add an answer or skip"/></div>)}
            <div className="form-footer"><button className="secondary" onClick={()=>go("new")}><ArrowLeft size={16}/> Back</button><button className="primary" disabled={busy} onClick={()=>void research()}>Continue Research <ArrowRight size={17}/></button></div>
          </div>
        </>}
        {view==="results" && current && <>
          <PageHeading eyebrow="RESEARCH RESULTS" title="Your research results" text="Potentially relevant provisions from the local sample collection."/>
          {busy && <div className="form-panel"><h3>Preparing research</h3><p>{["Understanding your problem","Identifying legal topics","Searching sample collection","Matching provisions","Preparing report"][step]}</p></div>}
          {!busy && <><div className="summary-panel"><span className="overline">PROBLEM UNDERSTANDING</span><p>{current.description}</p><div className="topic-list">{[...new Set(current.results.map(d=>d.area))].map(a=><span className="pill" key={a}>{a}</span>)}</div></div>
            <div className="section-heading section"><div><div className="overline">LOCAL COLLECTION</div><h2>Relevant legal documents <span className="count">{current.results.length}</span></h2></div><button className="secondary" onClick={()=>go("report")}><FileDown size={16}/> View report</button></div>
            {current.results.length ? <div className="doc-grid">{current.results.map(docCard)}</div> : <div className="empty"><Search size={25}/><h3>No matching documents</h3><p>The sample collection has limited consumer and contract coverage.</p></div>}
            <div className="summary-panel section"><h3>Important considerations</h3><p>Review the original agreement, evidence and dates. Commercial use may affect consumer eligibility. These matches do not establish liability or predict an outcome.</p><p className="muted small">{notice}</p></div></>}
          {!busy && aiAvailable && current.results.length>0 && <AskGroq key={current.id} id={current.id}/>}
        </>}
        {view==="history" && <><PageHeading eyebrow="WORKSPACE" title="Research history" text="Reopen or delete your local research sessions."/>{historyList(items)}</>}
        {(view==="saved" || view==="library") && <>
          <PageHeading eyebrow="DOCUMENT COLLECTION" title={view==="saved"?"Saved documents":"Legal library"} text={view==="saved"?"Your saved provisions from the sample collection.":"Browse the limited collection of source-linked Indian legal provisions."}/>
          {view==="library" && <div className="search-box"><Search size={18}/><input placeholder="Search titles, sections or topics" value={filter} onChange={e=>setFilter(e.target.value)}/></div>}
          <div className="doc-grid">{(view==="saved"?saved:docs.filter(d=>[d.title,d.section,d.area,...d.topics].join(" ").toLowerCase().includes(filter.toLowerCase()))).map(docCard)}</div>
          {(view==="saved"?saved:docs.filter(d=>[d.title,d.section,d.area,...d.topics].join(" ").toLowerCase().includes(filter.toLowerCase()))).length===0 && <div className="empty"><Bookmark size={25}/><h3>{view==="saved"?"No saved documents":"No matching provisions"}</h3><p>{view==="saved"?"Save a document from the library or results.":"Try another search term."}</p><button className="secondary" onClick={()=>go("library")}>Browse library</button></div>}
        </>}
        {view==="document" && selected && <>
          <button className="text-button back" onClick={()=>go(backView)}><ArrowLeft size={16}/> Back to {titleFor(backView)}</button>
          <PageHeading eyebrow="DOCUMENT DETAILS" title={selected.title} text={selected.section+" · "+selected.authority}/>
          <div className="form-panel"><div className="topic-list"><span className="pill">{selected.type}</span><span className="pill">{selected.jurisdiction}</span><span className="pill">{selected.year}</span></div>
            <h3 className="section">Relevant provision · {selected.section}</h3><div className="passage">{selected.passage}</div><p className="muted small">Paraphrase of the official source. Check the current text and commencement before relying on it.</p>
            <h3>Why it may matter</h3><p>{selected.reason}</p><div className="actions"><a className="primary" href={selected.source} target="_blank" rel="noreferrer">Open official source <ArrowRight size={16}/></a><button className="secondary" onClick={()=>toggleSave(selected)}><Bookmark size={16}/> {isSaved(selected.id)?"Remove saved":"Save document"}</button></div>
          </div>
        </>}
        {view==="report" && current && <>
          <div className="report-actions"><button className="text-button" onClick={()=>go("results")}><ArrowLeft size={16}/> Back to results</button><div className="actions"><button className="secondary" onClick={copyReport}>Copy report</button><button className="primary" onClick={()=>window.print()}><FileDown size={16}/> Print / Save PDF</button></div></div>
          <article className="form-panel report"><PageHeading eyebrow="DEMO RESEARCH REPORT" title="Legal research report" text={date(current.created_at)}/><h3>Original problem</h3><p>{current.description}</p><h3>Reported facts</h3><ul>{current.facts.map((f,i)=><li key={i}><strong>{f.label}</strong> — {f.value}</li>)}</ul>
            <h3>Follow-up answers</h3>{Object.entries(current.answers).filter(([,v])=>v).length?<ul>{Object.entries(current.answers).filter(([,v])=>v).map(([k,v])=><li key={k}>{k}: {v}</li>)}</ul>:<p>No follow-up answers supplied.</p>}
            <h3>Potentially relevant topics and documents</h3>{current.results.map(d=><div className="report-doc" key={d.id}><strong>{d.title} · {d.section}</strong><p>{d.area} · {d.passage}</p><p>{d.reason}</p><a href={d.source}>{d.source}</a></div>)}
            <h3>Missing information and limitations</h3><p>Check the agreement, purchase date, written response and location. The purpose of purchase may affect consumer eligibility.</p><p>{notice}</p>
          </article>
        </>}
        {view!=="home" && <div className="demo-banner"><span className="demo-tag">DEMO VERSION</span><span>{notice}</span></div>}
        <footer><span><Scale size={16}/> LexIndia Research Portal</span><span>Legal information only · Local demonstration</span></footer>
      </main>
    </div>
  </div>;
}
function PageHeading({eyebrow,title,text}:{eyebrow:string;title:string;text:string}) {
  return <div className="page-heading"><div className="overline">{eyebrow}</div><h1>{title}</h1><p>{text}</p></div>;
}

function AskGroq({id}:{id:string}) {
  const [question,setQuestion] = useState("");
  const [reply,setReply] = useState("");
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState("");
  async function ask() {
    setLoading(true); setReply(""); setError("");
    try {
      const response = await fetch(apiBase + `/research/${id}/ask`, post({question}));
      if (!response.ok || !response.body) throw new Error("Unable to get a Groq reply.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const {done,value} = await reader.read();
        if (done) break;
        const part = decoder.decode(value,{stream:true});
        setReply(previous=>previous+part);
      }
      setReply(previous=>previous+decoder.decode());
    } catch(e) { setError(e instanceof Error ? e.message : "Connection failed."); }
    finally { setLoading(false); }
  }
  return <section className="form-panel section">
    <div className="overline">GROQ · GPT-OSS 120B</div><h3>Ask about these sources</h3>
    <p className="muted small">Sending a question shares it and the matching source excerpts with Groq. Avoid personal details. Replies are AI-generated and may be inaccurate.</p>
    <form onSubmit={e=>{e.preventDefault();void ask();}}>
      <label htmlFor="groq-question">Your question</label>
      <textarea id="groq-question" required minLength={3} maxLength={2000} rows={3} value={question} onChange={e=>setQuestion(e.target.value)} placeholder="What does the relevant provision say about this situation?"/>
      <button className="primary" disabled={loading} type="submit">{loading?"Generating reply…":"Send to Groq"} <ArrowRight size={16}/></button>
    </form>
    {error && <p role="alert" className="alert error">{error}</p>}
    {reply && <div className="passage groq-reply" aria-live="polite">{reply}</div>}
  </section>;
}
