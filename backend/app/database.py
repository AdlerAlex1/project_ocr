from sqlalchemy import inspect, text
from sqlmodel import create_engine, Session
from app.models import User, Note, NoteAsset, NoteAnnotation

# Для продакшена меняй на postgresql://user:pass@host/db
SQLALCHEMY_DATABASE_URL = "sqlite:///./site_ocr.db"

engine = create_engine(SQLALCHEMY_DATABASE_URL, echo=False, future=True)

def get_session():
    with Session(engine) as session:
        yield session

# Создаем таблицы при старте (для простоты в одном файле)
from sqlmodel import SQLModel
SQLModel.metadata.create_all(engine)

# Add the nullable column to existing databases without inventing dates for old notes.
with engine.begin() as connection:
    note_columns = {
        column["name"] for column in inspect(connection).get_columns("notes")
    }
    if "created_at" not in note_columns:
        connection.execute(text("ALTER TABLE notes ADD COLUMN created_at DATETIME"))
