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
