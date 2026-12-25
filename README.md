# LexIndia Research Desk

Search Indian GST legislation, GST judgments, circulars, notifications, research and updates from a single form. The backend rejects unrelated queries and filters judgment matches to GST material. Results appear in five research categories with source links and available case analysis. Print or save the brief as PDF from the browser.

## Run locally

From the project directory, double-click **Start Portal.cmd** or start the servers separately.

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

```powershell
Set-Location frontend
npm.cmd run dev -- --hostname 127.0.0.1 --port 3000
```

Open http://127.0.0.1:3000. On a fresh checkout, create the Python 3.12 virtual environment and install `backend/requirements.txt`, then run `npm.cmd ci` in `frontend`.

## Sources and analysis

- Kanoon supplies indexed Central Acts and Supreme Court and High Court judgments. Coverage of tribunals and State Acts is incomplete.
- The Om Fuels example uses the supplied case text, with a linked secondary summary. It is labelled as supplied text.
- GST Council circulars and PIB press releases are fetched from their public pages and feeds. GDELT supplies recent news when available. The desk labels unavailable or rate-limited feeds.
- A bare section query searches GST legislation only and surfaces indexed GST judgments that cite the provision.
- The research desk is restricted to GST. Bare section-number queries resolve only against indexed GST legislation; unrelated queries are stopped before legal sources or the AI summary are requested.
- Groq generates summaries from retrieved text using the backend `GROQ_API_KEY` and `GROQ_MODEL` in `backend/.env`. Copy `backend/.env.example` for a new installation. If generation fails, the desk shows source metadata instead.

Commercial publications such as GST Law Times require licensed access. The demo can use text the user supplies and links to public case and government sources. It does not claim to search the publisher's complete book archive.

Search terms are sent to the public indexes and Groq. Avoid confidential information. Check the original source, applicable amendments and subsequent judgments before relying on a brief. The desk does not provide legal advice or guarantee exhaustive coverage.

## Checks

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe verify_live.py
Set-Location ..\frontend
npm.cmd run build
```

## My Books library (script-first, no LLM)

Search your own books/journals (e.g. GST Law Times) without opening them:
keyword, section, court and topic search over auto-tagged highlights and full
page text. Tagging and ranking are plain scripts - no API key needed.

- Seed: `backend/app/seed_library.json` (GST Law Times Vol. 115 Part 1 highlights).
- Add books in bulk: `cd backend && python ingest_book.py "path/to/*.pdf" --title "GST Law Times"`
- Or upload one PDF from the portal's "Add a book" section.
- API: `GET /api/library/stats`, `GET /api/library/search?q=&section=&court=&topic=`,
  `POST /api/library/books/upload?title=&volume=` (raw PDF body).
- Scanned image-only PDFs need OCR first. On Vercel free the SQLite copy is
  ephemeral, so the permanent library lives in the seed/ingest flow; move to a
  free Postgres (Neon/Supabase) + object storage for permanent uploads.
