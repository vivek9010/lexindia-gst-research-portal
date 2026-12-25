"""Add books to the library from the command line - no LLM, plain script.

Usage (from backend/):
  python ingest_book.py "D:/books/GST Law Times Vol 115.pdf" --title "GST Law Times" --volume "Vol. 115 : Part 1" --date 2026-12-03
  python ingest_book.py D:/books/*.pdf --title "GST Law Times"

Each PDF is text-extracted page by page, highlight lines are auto-detected,
and sections/courts/topics are auto-tagged. Re-running is safe (hash dedupe).
Scanned image-only PDFs need OCR first (no text layer to extract).
"""
import argparse
import glob
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))

from app.database import Base, Session, engine  # noqa: E402
from app.library import ingest_pdf, seed_library  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser(description="Ingest book PDFs into LexIndia library")
    parser.add_argument("files", nargs="+", help="PDF files or glob patterns")
    parser.add_argument("--title", default="", help="Book/journal title")
    parser.add_argument("--volume", default="", help="Volume / part")
    parser.add_argument("--date", default="", help="Issue date YYYY-MM-DD")
    parser.add_argument("--publisher", default="")
    args = parser.parse_args()

    Base.metadata.create_all(engine)
    paths = []
    for pattern in args.files:
        paths += glob.glob(pattern) or [pattern]
    with Session() as session:
        seed_library(session)
        for path in paths:
            data = Path(path).read_bytes()
            result = ingest_pdf(
                session, data,
                title=args.title or Path(path).stem,
                volume=args.volume, issue_date=args.date,
                publisher=args.publisher,
            )
            book = result["book"]
            print(f"{path}: {book['title']} {book['volume']} - "
                  f"{result.get('pages', book['total_pages'])} pages, "
                  f"{result.get('entries_detected', book['entries'])} entries"
                  f"{' (already in library)' if result.get('duplicate') else ''}")


if __name__ == "__main__":
    main()
