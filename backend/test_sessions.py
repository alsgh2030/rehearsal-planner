from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool
from unittest import TestCase
from uuid import uuid4

from fastapi.testclient import TestClient

from main import app
from database import Base, get_db


class SessionTests(TestCase):
    path = "/api/rehearsals/sessions"
    payload = {
        "title": "  저녁 합주  ", "date": "2026-12-22",
        "start_minute": 1380, "end_minute": 1440, "duration_slots": 2,
    }

    def setUp(self):
        # 테스트는 별도 메모리 DB로 실행해 실제 MySQL 일정을 건드리지 않습니다.
        engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        self.addCleanup(engine.dispose)
        Base.metadata.create_all(engine)

        def test_db():
            with Session(engine) as db:
                yield db

        app.dependency_overrides[get_db] = test_db
        self.addCleanup(app.dependency_overrides.pop, get_db)
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def test_create_and_load_from_a_new_client(self):
        created = self.client.post(self.path, json=self.payload)
        self.assertEqual(created.status_code, 201, created.text)
        session = created.json()
        self.assertEqual(session, self.payload | {"title": "저녁 합주", "id": session["id"]})
        with TestClient(app) as another_client:
            loaded = another_client.get(self.path + "/" + session["id"])
            self.assertEqual(loaded.json(), session)

    def test_missing_and_malformed_links(self):
        self.assertEqual(self.client.get(self.path + "/" + str(uuid4())).status_code, 404)
        created = self.client.post(self.path, json=self.payload)
        self.assertEqual(created.status_code, 201)
        self.assertEqual(self.client.get(self.path + "/" + str(uuid4())).status_code, 404)
        self.assertEqual(self.client.get(self.path + "/invalid-id").status_code, 422)

    def test_existing_empty_database_returns_not_found(self):
        self.assertEqual(self.client.get(self.path + "/" + str(uuid4())).status_code, 404)

    def test_invalid_inputs(self):
        for change in (
            {"title": "   "}, {"date": "2026-02-30"}, {"start_minute": 1081},
            {"start_minute": 1440}, {"end_minute": 1470}, {"end_minute": 1380},
            {"end_minute": 1350}, {"duration_slots": 3}, {"duration_slots": "2"},
        ):
            with self.subTest(change=change):
                response = self.client.post(self.path, json=self.payload | change)
                self.assertEqual(response.status_code, 422, response.text)
