from datetime import datetime, timezone
from typing import Optional
from sqlalchemy import Column, String, Text, UniqueConstraint
from sqlmodel import Field, SQLModel


class User(SQLModel, table=True):
    __tablename__ = "users"

    id: Optional[int] = Field(default=None, primary_key=True)
    email: str = Field(unique=True, index=True)
    username: Optional[str] = Field(
        default=None,
        sa_column=Column(
            "username",
            String(collation="NOCASE"),
            nullable=True,
            unique=True,
            index=True,
        ),
    )
    hashed_password: str


class UserSettings(SQLModel, table=True):
    __tablename__ = "user_settings"

    user_id: int = Field(foreign_key="users.id", primary_key=True)
    settings_json: str = Field(sa_column=Column(Text, nullable=False))


class Subject(SQLModel, table=True):
    __tablename__ = "subjects"
    __table_args__ = (UniqueConstraint("user_id", "name"),)

    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(index=True, max_length=80)
    user_id: int = Field(foreign_key="users.id", index=True)


class Note(SQLModel, table=True):
    __tablename__ = "notes"

    id: Optional[int] = Field(default=None, primary_key=True)
    filename: str
    text: str | None
    status: str  # "done", "error"
    user_id: int = Field(foreign_key="users.id", index=True)
    subject: str = "Без предмета"
    created_at: datetime | None = Field(
        default_factory=lambda: datetime.now(timezone.utc),
        nullable=True,
    )

class NoteAsset(SQLModel, table=True):
    __tablename__ = "note_assets"

    note_id: int = Field(foreign_key="notes.id", primary_key=True)
    storage_key: str
    media_type: str

class NoteAnnotation(SQLModel, table=True):
    __tablename__ = "note_annotations"

    note_id: int = Field(foreign_key="notes.id", primary_key=True)
    user_id: int = Field(foreign_key="users.id", index=True)
    image_width: int
    image_height: int
    fabric_json: str
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
