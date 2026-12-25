from datetime import datetime, timezone
from uuid import uuid4
from sqlalchemy import String, Text, JSON, DateTime
from sqlalchemy.orm import Mapped, mapped_column
from .database import Base

def uid():
    return str(uuid4())

def now():
    return datetime.now(timezone.utc)

class Research(Base):
    __tablename__ = "research"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    description: Mapped[str] = mapped_column(Text)
    state: Mapped[str] = mapped_column(String, default="")
    city: Mapped[str] = mapped_column(String, default="")
    category: Mapped[str] = mapped_column(String, default="")
    provider: Mapped[str] = mapped_column(String, default="Deterministic demo")
    status: Mapped[str] = mapped_column(String, default="draft")
    facts: Mapped[list] = mapped_column(JSON, default=list)
    answers: Mapped[dict] = mapped_column(JSON, default=dict)
    results: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

class Saved(Base):
    __tablename__ = "saved"
    document_id: Mapped[str] = mapped_column(String, primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

class Book(Base):
    __tablename__ = "books"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    title: Mapped[str] = mapped_column(String)
    subtitle: Mapped[str] = mapped_column(String, default="")
    volume: Mapped[str] = mapped_column(String, default="")
    issue_date: Mapped[str] = mapped_column(String, default="")
    publisher: Mapped[str] = mapped_column(String, default="")
    total_pages: Mapped[int] = mapped_column(default=0)
    source: Mapped[str] = mapped_column(String, default="upload")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)

class Page(Base):
    __tablename__ = "book_pages"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    book_id: Mapped[str] = mapped_column(String, index=True)
    page_no: Mapped[int] = mapped_column(default=0)
    text: Mapped[str] = mapped_column(Text, default="")

class Entry(Base):
    __tablename__ = "book_entries"
    id: Mapped[str] = mapped_column(String, primary_key=True, default=uid)
    book_id: Mapped[str] = mapped_column(String, index=True)
    headline: Mapped[str] = mapped_column(Text)
    page_ref: Mapped[str] = mapped_column(String, default="")
    body: Mapped[str] = mapped_column(Text, default="")
    sections: Mapped[list] = mapped_column(JSON, default=list)
    court: Mapped[str] = mapped_column(String, default="")
    topics: Mapped[list] = mapped_column(JSON, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
