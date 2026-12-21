from contextlib import closing
from datetime import date
from pathlib import Path
import sqlite3
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator, model_validator

router = APIRouter(prefix="/api/rehearsals/sessions", tags=["합주 일정"])


class SessionInput(BaseModel):
    title: str = Field(max_length=80)
    date: date
    start_minute: int = Field(strict=True, ge=0, le=1410, multiple_of=30)
    end_minute: int = Field(strict=True, ge=30, le=1440, multiple_of=30)
    duration_slots: int = Field(strict=True, ge=1, le=8)

    @field_validator("title")
    @classmethod
    def clean_title(cls, value):
        if not value.strip():
            raise ValueError("일정 이름을 입력해 주세요.")
        return value.strip()

    @model_validator(mode="after")
    def check_window(self):
        # 24:00은 1440분으로 저장해 같은 날짜의 00:00과 구분합니다.
        if self.end_minute <= self.start_minute:
            raise ValueError("종료 시각은 시작 시각보다 늦어야 해요.")
        if self.end_minute - self.start_minute < self.duration_slots * 30:
            raise ValueError("후보 시간 범위가 합주 길이보다 짧아요.")
        return self


class SessionView(SessionInput):
    id: UUID


def database_path():
    # 실행 위치가 달라져도 같은 DB를 사용합니다. 테스트에서는 임시 DB로 교체합니다.
    return Path(__file__).with_name("rehearsals.sqlite3")


def connect(path):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    return db


def ensure_schema(db):
    db.execute("""
        CREATE TABLE IF NOT EXISTS sessions (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            date TEXT NOT NULL,
            start_minute INTEGER NOT NULL,
            end_minute INTEGER NOT NULL,
            duration_slots INTEGER NOT NULL
        )
    """)


@router.post("", response_model=SessionView, status_code=201)
def create_session(body: SessionInput, path: Path = Depends(database_path)):
    session_id = uuid4()
    # 변경사항을 커밋하는 with db와 연결을 닫는 closing은 역할이 다릅니다.
    with closing(connect(path)) as db, db:
        ensure_schema(db)
        db.execute(
            "INSERT INTO sessions VALUES (?, ?, ?, ?, ?, ?)",
            (str(session_id), body.title, body.date.isoformat(),
             body.start_minute, body.end_minute, body.duration_slots),
        )
    return SessionView(id=session_id, **body.model_dump())


@router.get("/{session_id}", response_model=SessionView)
def read_session(session_id: UUID, path: Path = Depends(database_path)):
    not_found = HTTPException(404, "이 합주 일정을 찾을 수 없어요.")
    if not path.is_file():
        raise not_found
    with closing(connect(path)) as db, db:
        ensure_schema(db)
        row = db.execute("SELECT * FROM sessions WHERE id = ?", (str(session_id),)).fetchone()
    if row is None:
        raise not_found
    return dict(row)
