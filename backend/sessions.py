from datetime import date
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator, model_validator
from sqlalchemy.orm import Session

from database import get_db
from models import RehearsalSession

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


@router.post("", response_model=SessionView, status_code=201)
def create_session(body: SessionInput, db: Session = Depends(get_db)):
    session_id = uuid4()
    # 입력값을 모델 객체로 변환하고 MySQL의 sessions 테이블에 저장합니다.
    session = RehearsalSession(id=str(session_id), **body.model_dump())
    db.add(session)
    db.commit()
    return SessionView(id=session_id, **body.model_dump())


@router.get("/{session_id}", response_model=SessionView)
def read_session(session_id: UUID, db: Session = Depends(get_db)):
    # 공유 링크의 ID(기본 키)로 해당 일정 한 건을 찾습니다.
    session = db.get(RehearsalSession, str(session_id))
    if session is None:
        raise HTTPException(404, "이 합주 일정을 찾을 수 없어요.")
    return SessionView(
        id=session_id,
        title=session.title,
        date=session.date,
        start_minute=session.start_minute,
        end_minute=session.end_minute,
        duration_slots=session.duration_slots,
    )
