"""MySQL 테이블 초기화와 기존 SQLite 일정의 선택적 복사."""
import argparse
from pathlib import Path
import sqlite3
from uuid import UUID

from sqlalchemy.orm import Session

from database import Base, get_engine
from models import RehearsalSession
from sessions import SessionInput


def import_sqlite(engine):
    # 원래 SQLite 파일은 읽기 전용으로 열어 변경하거나 지우지 않습니다.
    path = Path(__file__).with_name("rehearsals.sqlite3")
    if not path.is_file():
        print("복사할 SQLite 파일이 없습니다.")
        return

    source = sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)
    source.row_factory = sqlite3.Row
    try:
        rows = source.execute("SELECT * FROM sessions").fetchall()
    finally:
        source.close()

    count = 0
    with Session(engine) as db, db.begin():
        for row in rows:
            data = dict(row)
            session_id = str(UUID(data.pop("id")))
            # 기존 데이터도 현재 API의 유효성 검사와 같은 규칙을 통과해야 합니다.
            body = SessionInput.model_validate(data)
            existing = db.get(RehearsalSession, session_id)
            if existing is None:
                db.add(RehearsalSession(id=session_id, **body.model_dump()))
                count += 1
            elif any(getattr(existing, key) != value for key, value in body.model_dump().items()):
                # 같은 ID의 내용이 다르면 덮어쓰지 않고 전체 복사를 취소합니다.
                raise ValueError("같은 ID의 다른 일정이 있어 복사를 중단합니다.")
    print(f"일정 {count}개 복사 완료. 기존 SQLite 파일은 보존했습니다.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--import-sqlite", action="store_true")
    args = parser.parse_args()
    engine = get_engine()
    # Workbench에서 데이터베이스를 먼저 만든 뒤 실행하면 테이블이 생성됩니다.
    Base.metadata.create_all(engine)
    print("MySQL 테이블 준비 완료.")
    if args.import_sqlite:
        import_sqlite(engine)
