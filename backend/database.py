from functools import lru_cache
import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import HTTPException
from sqlalchemy import URL, create_engine
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import DeclarativeBase, Session

# 비밀번호는 코드나 GitHub가 아닌 backend/.env에서 읽습니다.
load_dotenv(Path(__file__).with_name(".env"))
logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    """모델들이 공통으로 상속받는 SQLAlchemy 기본 클래스."""


@lru_cache(maxsize=1)
def get_engine():
    # 추천 기능은 DB가 필요 없으므로, 세션 기능을 이용할 때만 연결합니다.
    password = os.getenv("MYSQL_PASSWORD")
    if password is None or password == "":
        raise RuntimeError("backend/.env에 MYSQL_PASSWORD를 설정해 주세요.")

    # URL.create를 사용하면 비밀번호에 @, # 같은 특수문자가 있어도 안전합니다.
    url = URL.create(
        "mysql+pymysql",
        username=os.getenv("MYSQL_USER", "root"),
        password=password,
        host=os.getenv("MYSQL_HOST", "127.0.0.1"),
        port=int(os.getenv("MYSQL_PORT", "3306")),
        database=os.getenv("MYSQL_DATABASE", "rehearsal_planner"),
        query={"charset": "utf8mb4"},
    )
    return create_engine(url, pool_pre_ping=True, connect_args={"connect_timeout": 5})


def get_db():
    """요청 한 번마다 DB 세션을 열고, 응답을 마치면 닫습니다."""
    try:
        with Session(get_engine()) as db:
            try:
                yield db
            except SQLAlchemyError:
                db.rollback()
                raise
    except (RuntimeError, ValueError, SQLAlchemyError):
        # 접속 오류의 상세 내용을 응답에 넣으면 비밀번호 등 설정이 노출될 수 있습니다.
        logger.warning("합주 DB 연결 또는 저장 실패")
        raise HTTPException(503, "MySQL 연결 설정과 DB 상태를 확인해 주세요.") from None
