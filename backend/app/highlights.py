"""Internet-wide GST highlights, presented like a law journal's Highlights page.

Script-first aggregation (no LLM): Kanoon judgments + Act sections, GST Council
circulars, PIB releases, GDELT news and Crossref papers are normalised into
highlight entries with auto section/court/topic tags, facets and filters -
the Indian Kanoon style of search (court/date/type filters, citations,
cited-by style follow-up searches), presented book-style.
"""
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from html import unescape

import httpx

from .library import tag_entry
from .live_research import KANOON, STOP, get, gst_circulars, is_gst_result, news_search, words


def _clean(text: str) -> str:
    return " ".join(re.sub(r"<[^>]+>", " ", unescape(text or "")).split())


def _headline(title: str, snippet: str) -> str:
    """Book-style headnote line: first meaningful sentence, else the title."""
    text = _clean(snippet)
    for sentence in re.split(r"(?<=[.!?])\s+", text):
        s = sentence.strip(" -–—")
        if 40 <= len(s) <= 220 and not s.isupper() and s[0].isupper() and not s.endswith((" v.", " vs.", " versus")):
            return s
    return title


def _entry(kind, title, snippet, url, source, date="", court="", citation="", score=0, doc_id=""):
    headline = _headline(title, snippet)
    tags = tag_entry(f"{title} {headline}", snippet)
    year = ""
    m = re.search(r"(19|20)\d{2}", date or "")
    if m:
        year = m.group(0)
    return {
        "kind": kind, "headline": headline, "title": title,
        "snippet": _clean(snippet)[:420], "url": url, "source": source,
        "date": date, "year": year, "court": court or tags["court"],
        "citation": citation, "sections": tags["sections"],
        "topics": tags["topics"], "score": score, "doc_id": doc_id,
    }


def _judgments(query: str):
    tokens = [w for w in words(query) if w not in STOP]
    result = get(KANOON + "/v1/judgments/search",
                 {"q": " ".join(["GST", *tokens[:8]]), "limit": 20})
    out = []
    for hit in (result or {}).get("data", []):
        if not is_gst_result(hit):
            continue
        search = hit.get("search") or {}
        out.append(_entry(
            "Judgment", hit.get("title", ""), search.get("highlight", ""),
            hit.get("html_url") or (hit.get("source") or {}).get("pdf_url"),
            "Indian Kanoon index", date=hit.get("decision_date") or "",
            court=(hit.get("court") or {}).get("name", ""),
            citation=", ".join(hit.get("citations") or []),
            score=float(search.get("rank") or 0), doc_id=hit.get("id",""),
        ))
    return out


def _laws(query: str):
    scoped = query if re.search(r"\bgst|cgst|igst\b", query, re.I) else "GST " + query
    data = get(KANOON + "/v1/acts/search", {"q": scoped, "limit": 12})
    out = []
    for s in (data or {}).get("data", []):
        if not re.search(r"goods and services tax|\bgst\b", s.get("act_title", ""), re.I):
            continue
        title = s.get("citation") or s.get("act_title", "")
        out.append(_entry(
            "Law", title, s.get("heading") or s.get("snippet") or s.get("text", ""),
            s.get("html_url") or s.get("url"), "Kanoon Acts index", score=4,
        ))
    return out


def _official(query: str):
    out = []
    circulars = gst_circulars(query) or gst_circulars("GST")
    for item in circulars:
        out.append(_entry("Circular", item["title"], item.get("kind", ""),
                          item["url"], "GST Council", date=item.get("seen", ""), score=3))
    news = news_search(query)
    for item in news.get("items", []):
        if item.get("domain") == "GST Council":
            continue
        kind = "Official update" if item.get("domain") == "Press Information Bureau" else "News"
        out.append(_entry(kind, item["title"], item.get("description", ""),
                          item["url"], item.get("domain", ""), date=item.get("seen", ""), score=2))
    return out


def _papers(query: str):
    try:
        r = httpx.get("https://api.crossref.org/works",
                      params={"query.bibliographic": "India GST " + query,
                              "filter": "type:journal-article", "rows": 8}, timeout=12)
        r.raise_for_status()
        items = r.json().get("message", {}).get("items", [])
    except (httpx.HTTPError, ValueError):
        return []
    out = []
    for item in items:
        title = (item.get("title") or [""])[0]
        abstract = _clean(item.get("abstract", ""))
        if not re.search(r"\bgst\b|goods and services tax", f"{title} {abstract}", re.I):
            continue
        date = ""
        parts = ((item.get("published") or {}).get("date-parts") or [[]])[0]
        if parts:
            date = "-".join(str(p) for p in parts)
        out.append(_entry("Research paper", title, abstract, item.get("URL"),
                          item.get("container-title", ["Crossref"])[0] if item.get("container-title") else "Crossref",
                          date=date, citation=f"DOI {item.get('DOI','')}" if item.get("DOI") else "", score=1))
    return out


def highlights(query: str, kind: str = "", court: str = "", year: str = "",
               topic: str = "", section: str = "", sort: str = "relevance") -> dict:
    query = (query or "GST").strip() or "GST"
    parsed = parse_advanced(query)
    fetch_query = parsed["base_query"] if parsed["advanced"] else query
    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = [pool.submit(fn, fetch_query) for fn in (_judgments, _laws, _official, _papers)]
        entries = [e for f in futures for e in f.result()]
    # de-duplicate by title, keep highest score
    best = {}
    for e in entries:
        key = re.sub(r"\W+", "", e["title"].lower())[:90]
        if key and (key not in best or e["score"] > best[key]["score"]):
            best[key] = e
    entries = list(best.values())
    entries = apply_advanced(entries, parsed)
    qterms = [w for w in words(fetch_query) if w not in STOP and w != "gst"]
    for e in entries:
        hay = f"{e['title']} {e['headline']} {e['snippet']}".lower()
        e["score"] = e["score"] / 10 + sum(3 if t in e["headline"].lower() else 1 for t in qterms if t in hay)

    def facet(field, multi=False):
        counts = {}
        for e in entries:
            values = e[field] if multi else [e[field]]
            for v in values:
                if v:
                    counts[v] = counts.get(v, 0) + 1
        return sorted(counts.items(), key=lambda x: -x[1])

    facets = {"kinds": facet("kind"), "courts": facet("court"),
              "years": sorted(facet("year"), reverse=True),
              "topics": facet("topics", multi=True),
              "sections": facet("sections", multi=True)[:20]}

    def keep(e):
        return (not kind or e["kind"] == kind) and (not court or e["court"] == court) \
            and (not year or e["year"] == year) and (not topic or topic in e["topics"]) \
            and (not section or section in e["sections"])

    shown = [e for e in entries if keep(e)]
    if sort == "date":
        def _date_key(e):
            d = e["date"]
            m = re.match(r"(\d{2})-(\d{2})-(\d{4})", d)
            return f"{m.group(3)}-{m.group(2)}-{m.group(1)}" if m else d
        shown.sort(key=_date_key, reverse=True)
    else:
        shown.sort(key=lambda e: -e["score"])
    return {
        "query": query, "total": len(entries), "shown": len(shown),
        "entries": shown[:50], "facets": facets,
        "sources": ["Indian Kanoon index", "GST Council circulars",
                    "Press Information Bureau", "GDELT news", "Crossref papers"],
        "checked_at": datetime.now(timezone.utc).isoformat(),
        "advanced": parsed,
        "note": "Internet search presented as journal highlights. Verify against the original source before relying on it.",
    }


def document_reader(doc_id: str = "", url: str = "") -> dict:
    """Kanoon-style document page: full text segmented by script into
    Facts / Issue / Arguments / Reasoning / Conclusion. No LLM."""
    from .live_research import fetch_source_text, get as _get
    title, court, date, citation, pages = "", "", "", "", []
    if doc_id:
        meta = _get(KANOON + "/v1/judgments/" + doc_id) or {}
        title = meta.get("title", "")
        court = (meta.get("court") or {}).get("name", "")
        date = meta.get("decision_date") or ""
        citation = ", ".join(meta.get("citations") or [])
        text_data = _get(KANOON + "/v1/judgments/" + doc_id + "/text") or {}
        pages = text_data.get("pages", [])
        url = url or meta.get("html_url", "")
    text = "\n\n".join(p.get("text", "") for p in pages if p.get("text"))
    if not text and url:
        fetched = fetch_source_text(url)
        text = fetched.get("text", "")
        pages = fetched.get("pages", [])
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n|(?<=\.)\s+(?=\d+\.\s)", text) if len(p.strip()) > 40]
    buckets = {"Facts": [], "Issue": [], "Arguments": [], "Reasoning": [], "Conclusion": [], "Full text": []}
    rules = [
        ("Conclusion", r"\b(appeal (is )?(allowed|dismissed)|petition (is )?(allowed|dismissed)|we (hold|conclude|direct)|in the result|ordered accordingly|disposed of)\b"),
        ("Issue", r"\b(question (of law|for consideration)|issue (is|before)|whether)\b"),
        ("Arguments", r"\b(learned counsel|submitted that|argued that|contention|on behalf of)\b"),
        ("Reasoning", r"\b(we are of the (view|opinion)|in our (view|opinion)|it is (clear|evident)|perusal|analysis|reasoning)\b"),
        ("Facts", r"\b(facts|petitioner|respondent|assessment|notice|order dated|impugned)\b"),
    ]
    for para in paragraphs[:220]:
        placed = False
        for name, pattern in rules:
            if re.search(pattern, para, re.I):
                buckets[name].append(para[:1600]); placed = True; break
        if not placed:
            buckets["Full text"].append(para[:1600])
    sections = [{"name": k, "paragraphs": v[:14]} for k, v in buckets.items() if v]
    return {"title": title, "court": court, "date": date, "citation": citation,
            "url": url, "pages": len(pages), "sections": sections,
            "note": "Segmented by script from the source text. Verify against the original judgment."}


def parse_advanced(query: str) -> dict:
    """Kanoon-style operators, script only:
    "exact phrase", AND/ANDD, OR/ORR, NOT/NOTT, -word,
    title:, cite:, court:, section:, topic:, year:, kind:"""
    phrases = re.findall(r'"([^"]+)"', query)
    rest = re.sub(r'"[^"]+"', " ", query)
    fields = {}
    for name in ("title", "cite", "court", "section", "topic", "year", "kind"):
        m = re.search(rf'\b{name}:\s*(?:"([^"]+)"|([^\s]+))', rest, re.I)
        if m:
            fields[name] = (m.group(1) or m.group(2)).strip()
            rest = rest.replace(m.group(0), " ")
    rest = re.sub(r"\bANDD\b", "AND", rest); rest = re.sub(r"\bORR\b", "OR", rest)
    rest = re.sub(r"\bNOTT\b", "NOT", rest)
    excluded = re.findall(r"(?:\bNOT\s+|-)([A-Za-z0-9\-]+)", rest)
    rest = re.sub(r"\bNOT\s+[A-Za-z0-9\-]+", " ", rest)
    rest = re.sub(r"\s-[A-Za-z0-9\-]+", " ", rest)
    or_groups = []
    if re.search(r"\bOR\b", rest):
        or_groups = [[w for w in words(part) if w not in STOP and w != "and"]
                     for part in re.split(r"\bOR\b", rest)]
        or_groups = [g for g in or_groups if g]
    required = [w for w in words(rest) if w not in STOP and w not in ("and", "or")]
    base_terms = required + [w for phrase in phrases for w in words(phrase)]
    if "section" in fields:
        base_terms += ["section", fields["section"]]
    if "cite" in fields:
        base_terms += words(fields["cite"])
    return {"phrases": phrases, "fields": fields, "excluded": [e.lower() for e in excluded],
            "required": required, "or_groups": or_groups,
            "base_query": " ".join(dict.fromkeys(base_terms)) or "GST",
            "advanced": bool(phrases or fields or excluded or or_groups or re.search(r"\bAND\b", query))}


def apply_advanced(entries: list, parsed: dict) -> list:
    def hay(e):
        return f"{e['title']} {e['headline']} {e['snippet']} {e['court']} {e['citation']} {' '.join(e['sections'])} {' '.join(e['topics'])}".lower()
    out = []
    for e in entries:
        text = hay(e)
        if any(phrase.lower() not in text for phrase in parsed["phrases"]):
            continue
        if any(word in text for word in parsed["excluded"]):
            continue
        fields = parsed["fields"]
        if "title" in fields and fields["title"].lower() not in e["title"].lower():
            continue
        if "cite" in fields and fields["cite"].lower() not in e["citation"].lower():
            continue
        if "court" in fields and fields["court"].lower() not in e["court"].lower():
            continue
        if "section" in fields and fields["section"] not in " ".join(e["sections"]):
            continue
        if "topic" in fields and fields["topic"].lower() not in " ".join(e["topics"]).lower():
            continue
        if "year" in fields and e["year"] != fields["year"]:
            continue
        if "kind" in fields and e["kind"].lower() != fields["kind"].lower():
            continue
        if parsed["or_groups"] and not any(all(w in text for w in group) for group in parsed["or_groups"]):
            continue
        out.append(e)
    return out


def weekly_issue() -> dict:
    """Book-style weekly issue: latest internet highlights grouped like a journal."""
    from datetime import date, timedelta
    today = date.today()
    monday = today - timedelta(days=today.weekday())
    queries = ["GST", "GST ITC refund", "GST e-way bill", "GST appeal GSTAT"]
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(lambda q: highlights(q, sort="date"), queries))
    best = {}
    for result in results:
        for e in result["entries"]:
            key = re.sub(r"\W+", "", e["title"].lower())[:90]
            if key and key not in best:
                best[key] = e
    entries = list(best.values())
    def group(kinds, limit=8):
        picked = [e for e in entries if e["kind"] in kinds]
        picked.sort(key=lambda e: e["date"], reverse=True)
        return picked[:limit]
    topics = {}
    for e in entries:
        for t in e["topics"]:
            topics[t] = topics.get(t, 0) + 1
    return {
        "issue": f"Week of {monday.strftime('%d %B %Y')}",
        "issue_no": f"{today.isocalendar().year}-W{today.isocalendar().week:02d}",
        "total": len(entries),
        "sections": [
            {"name": "Judgments", "entries": group(["Judgment"])},
            {"name": "Circulars & Official Updates", "entries": group(["Circular", "Official update", "Law"])},
            {"name": "News & Research", "entries": group(["News", "Research paper"])},
        ],
        "topic_roundup": sorted(topics.items(), key=lambda x: -x[1])[:10],
        "note": "Auto-built weekly issue from internet sources, script only. Verify against originals.",
    }
