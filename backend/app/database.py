from sqlalchemy import inspect, text
from sqlmodel import create_engine, Session
from app.models import User, Subject, Note, NoteAsset, NoteAnnotation

# Для продакшена меняй на postgresql://user:pass@host/db
SQLALCHEMY_DATABASE_URL = "sqlite:///./site_ocr.db"

engine = create_engine(SQLALCHEMY_DATABASE_URL, echo=False, future=True)

def get_session():
    with Session(engine) as session:
        yield session

# Создаем таблицы при старте (для простоты в одном файле)
from sqlmodel import SQLModel
SQLModel.metadata.create_all(engine)

if "nickname" not in {column["name"] for column in inspect(engine).get_columns("users")}:
    with engine.begin() as connection:
        connection.execute(text("ALTER TABLE users ADD COLUMN nickname VARCHAR"))

with engine.begin() as connection:
    connection.execute(
        text("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_nickname ON users (nickname)")
    )
