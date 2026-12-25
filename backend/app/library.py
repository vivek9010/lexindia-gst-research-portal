"""Script-first book library: ingest, auto-tag and search without any LLM.

Books (weekly journals like GST Law Times, bare acts, commentaries) are stored
as books -> pages (full extracted text) -> entries (highlight/headnote lines).
Tagging (sections, courts, topics) and search ranking are plain regex/dict
scripts, so the library works with no API key and no LLM dependency.
"""
import hashlib
import json
import re
from pathlib import Path

from sqlalchemy import select

from .models import Book, Entry, Page

SEED_PATH = Path(__file__).with_name("seed_library.json")

TOPICS = {
    "ITC": ["itc", "input tax credit", "credit reversal", "gstr-3b", "gstr-2b"],
    "E-Way Bill": ["e-way", "eway"],
    "E-Invoice": ["e-invoice", "e-invoicing", "invoice"],
    "Refund": ["refund", "unutilised", "zero-rated"],
    "SEZ / Export": ["sez", "export", "igst"],
    "Search & Seizure": ["search", "seizure", "sealed", "inspection", "summon", "survey"],
    "Penalty": ["penalty", "section 129", "detention"],
    "Appeal / GSTAT": ["appeal", "gstat", "tribunal"],
    "RCM": ["rcm", "reverse charge"],
    "Valuation": ["valuation", "value of supply", "cess"],
    "Registration": ["registration", "cancelled", "cancellation"],
    "Demand & Recovery": ["drc", "demand", "recovery", "deposit", "quantification"],
    "Place of Supply": ["place of supply"],
    "Classification / Rate": ["classification", "rate of tax", "hsn", "exemption"],
    "Anti-profiteering": ["section 171", "profiteering", "additional itc benefit"],
    "Circular / Notification": ["circular", "notification", "cbic", "instruction"],
}

SYNONYMS = {
    "itc": ["input tax credit"], "input tax credit": ["itc"],
    "rcm": ["reverse charge"], "reverse charge": ["rcm"],
    "eway": ["e-way bill"], "e-way": ["eway"],
    "hc": ["high court"], "sc": ["supreme court"],
    "gstat": ["gst appellate tribunal", "appeal"],
}

COURTS = [
    (r"\bS\.?\s?C\.?\b|Supreme Court", "Supreme Court"),
    (r"Mad\.?\s?H\.?\s?C\.?|Madras High Court", "Madras High Court"),
    (r"Kar\.?\s?H\.?\s?C\.?|Karnataka High Court", "Karnataka High Court"),
    (r"Gau\.?\s?H\.?\s?C\.?|Gauhati High Court", "Gauhati High Court"),
    (r"Bom\.?\s?H\.?\s?C\.?|Bombay High Court", "Bombay High Court"),
    (r"Del\.?\s?H\.?\s?C\.?|Delhi High Court", "Delhi High Court"),
    (r"Guj\.?\s?H\.?\s?C\.?|Gujarat High Court", "Gujarat High Court"),
    (r"All\.?\s?H\.?\s?C\.?|Allahabad High Court", "Allahabad High Court"),
    (r"Tri\.?\s?-?\s?GST\s?-?\s?([A-Za-z]+)", None),  # GSTAT bench, city captured
    (r"GSTAT", "GSTAT"),
    (r"\bH\.?\s?C\.?\b|High Court", "High Court"),
]


def extract_sections(text: str) -> list[str]:
    found = []
    for m in re.finditer(r"(?:section|sec\.?)\s*(\d+[A-Z]?(?:\(\d+[A-Z]?\))?)", text, re.I):
        label = f"Section {m.group(1).upper()}"
        if label not in found:
            found.append(label)
    for m in re.finditer(r"\brule\s*(\d+[A-Z]?(?:\(\d+\))?)", text, re.I):
        label = f"Rule {m.group(1).upper()}"
        if label not in found:
            found.append(label)
    return found


def extract_court(text: str) -> str:
    for pattern, name in COURTS:
        m = re.search(pattern, text)
        if m:
            return name or f"GSTAT - {m.group(1)}"
    return ""


def extract_topics(text: str) -> list[str]:
    low = text.lower()
    return [topic for topic, keys in TOPICS.items() if any(k in low for k in keys)]


def tag_entry(headline: str, body: str = "") -> dict:
    text = f"{headline} {body}"
    return {
        "sections": extract_sections(text),
        "court": extract_court(text),
        "topics": extract_topics(text),
    }


def _book_key(title: str, volume: str) -> str:
    return hashlib.sha1(f"{title}|{volume}".lower().encode()).hexdigest()[:16]


def seed_library(session) -> None:
    """Load bundled seed books once (idempotent by title+volume)."""
    if not SEED_PATH.exists():
        return
    data = json.loads(SEED_PATH.read_text(encoding="utf-8"))
    for item in data.get("books", []):
        key = _book_key(item["title"], item.get("volume", ""))
        if session.get(Book, key):
            continue
        book = Book(
            id=key, title=item["title"], subtitle=item.get("subtitle", ""),
            volume=item.get("volume", ""), issue_date=item.get("issue_date", ""),
            publisher=item.get("publisher", ""), total_pages=item.get("total_pages", 0),
            source="seed",
        )
        session.add(book)
        for e in item.get("entries", []):
            tags = tag_entry(e["headline"])
            session.add(Entry(
                book_id=key, headline=e["headline"], page_ref=e.get("page_ref", ""),
                body=e.get("body", ""), **tags,
            ))
    session.commit()


def ingest_pdf(session, content: bytes, title: str, volume: str = "",
               issue_date: str = "", publisher: str = "") -> dict:
    """Extract every page with PyMuPDF, store page text, and auto-detect
    highlight/headnote lines as searchable entries. No LLM involved."""
    import pymupdf

    digest = hashlib.sha1(content).hexdigest()[:16]
    existing = session.get(Book, digest)
    if existing:
        return {"book": serialize_book(session, existing), "duplicate": True}
    with pymupdf.open(stream=content, filetype="pdf") as pdf:
        pages = [page.get_text() for page in pdf]
    book = Book(id=digest, title=title or "Untitled book", volume=volume,
                issue_date=issue_date, publisher=publisher,
                total_pages=len(pages), source="upload")
    session.add(book)
    entries = 0
    for i, text in enumerate(pages, start=1):
        clean = re.sub(r"[ \t]+", " ", text).strip()
        if clean:
            session.add(Page(book_id=digest, page_no=i, text=clean[:20000]))
        for headline, page_ref in detect_entries(clean):
            tags = tag_entry(headline)
            session.add(Entry(book_id=digest, headline=headline,
                              page_ref=page_ref or str(i), **tags))
            entries += 1
    session.commit()
    return {"book": serialize_book(session, book), "pages": len(pages),
            "entries_detected": entries, "duplicate": False,
            "note": "Scanned/image-only pages have no text layer; OCR is needed for those."}


def detect_entries(page_text: str) -> list[tuple[str, str]]:
    """Find highlight-style lines: checkbox bullets or lines ending in a page ref."""
    found = []
    for raw in page_text.splitlines():
        line = raw.strip(" \t☑✓✔•-")
        if len(line) < 25 or len(line) > 320:
            continue
        m = re.match(r"^(.*?)\s*\.{3,}\s*([A-Z]?\d+(?:\s?-\s?[A-Z]?\d+)?)$", line)
        if m:
            found.append((m.group(1).strip(), m.group(2).replace(" ", "")))
        elif raw.strip()[:1] in "☑✓✔" and len(line) > 30:
            found.append((line, ""))
    # de-duplicate, keep order
    seen, out = set(), []
    for h, p in found:
        if h.lower() not in seen:
            seen.add(h.lower())
            out.append((h, p))
    return out[:80]


def serialize_book(session, book: Book) -> dict:
    count = len(session.scalars(select(Entry).where(Entry.book_id == book.id)).all())
    return {"id": book.id, "title": book.title, "subtitle": book.subtitle,
            "volume": book.volume, "issue_date": book.issue_date,
            "publisher": book.publisher, "total_pages": book.total_pages,
            "source": book.source, "entries": count}


def serialize_entry(session, entry: Entry, score: int = 0, snippet: str = "") -> dict:
    book = session.get(Book, entry.book_id)
    return {"id": entry.id, "headline": entry.headline, "page_ref": entry.page_ref,
            "sections": entry.sections, "court": entry.court, "topics": entry.topics,
            "book": book.title if book else "", "volume": book.volume if book else "",
            "issue_date": book.issue_date if book else "",
            "score": score, "snippet": snippet}


def _terms(query: str) -> list[str]:
    base = [t for t in re.findall(r"[a-z0-9][a-z0-9\-]*", query.lower()) if len(t) > 2]
    extra = []
    for t in base:
        extra += SYNONYMS.get(t, [])
    return list(dict.fromkeys(base + extra))


def search_library(session, query: str, section: str = "", court: str = "",
                   topic: str = "", limit: int = 40) -> dict:
    terms = _terms(query)
    entries = session.scalars(select(Entry)).all()
    pages = session.scalars(select(Page)).all()
    results = []
    for e in entries:
        if section and section.lower() not in " ".join(e.sections).lower():
            continue
        if court and court.lower() not in e.court.lower():
            continue
        if topic and topic.lower() not in " ".join(e.topics).lower():
            continue
        hay = f"{e.headline} {' '.join(e.sections)} {e.court} {' '.join(e.topics)} {e.body}".lower()
        score = sum(3 if t in e.headline.lower() else 1 for t in terms if t in hay)
        if query and score == 0:
            continue
        if re.search(r"\d+", query) and any(re.search(r"\d+", query).group() in s for s in e.sections):
            score += 5
        results.append(serialize_entry(session, e, score))
    results.sort(key=lambda r: -r["score"])
    page_hits = []
    if terms:
        for p in pages:
            low = p.text.lower()
            hits = sum(low.count(t) for t in terms)
            if hits:
                first = min((low.find(t) for t in terms if t in low), default=0)
                snippet = p.text[max(0, first - 120):first + 280].replace("\n", " ")
                book = session.get(Book, p.book_id)
                page_hits.append({"book": book.title if book else "",
                                  "volume": book.volume if book else "",
                                  "page_no": p.page_no, "hits": hits,
                                  "snippet": snippet})
        page_hits.sort(key=lambda r: -r["hits"])
    return {"query": query, "entries": results[:limit],
            "page_hits": page_hits[:15],
            "total_entries": len(entries)}


def library_stats(session) -> dict:
    books = session.scalars(select(Book).order_by(Book.issue_date.desc())).all()
    entries = session.scalars(select(Entry)).all()
    topics: dict[str, int] = {}
    sections: dict[str, int] = {}
    courts: dict[str, int] = {}
    for e in entries:
        for t in e.topics:
            topics[t] = topics.get(t, 0) + 1
        for s in e.sections:
            sections[s] = sections.get(s, 0) + 1
        if e.court:
            courts[e.court] = courts.get(e.court, 0) + 1
    return {
        "books": [serialize_book(session, b) for b in books],
        "total_books": len(books), "total_entries": len(entries),
        "topics": sorted(topics.items(), key=lambda x: -x[1]),
        "sections": sorted(sections.items(), key=lambda x: -x[1])[:30],
        "courts": sorted(courts.items(), key=lambda x: -x[1]),
        "latest": [serialize_entry(session, e) for e in entries[-17:]][::-1],
    }
