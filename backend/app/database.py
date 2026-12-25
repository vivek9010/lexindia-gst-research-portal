import os
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

_db_path = "/tmp/legal_demo.db" if os.environ.get("VERCEL") else "./legal_demo.db"
engine = create_engine(f"sqlite:///{_db_path}", connect_args={"check_same_thread": False})
Session = sessionmaker(bind=engine, expire_on_commit=False)

class Base(DeclarativeBase):
    pass
