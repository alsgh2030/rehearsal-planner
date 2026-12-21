from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from uuid import uuid4

from fastapi.testclient import TestClient

from main import app
from sessions import database_path


class SessionTests(TestCase):
    path = "/api/rehearsals/sessions"
    payload = {
        "title": "  저녁 합주  ", "date": "2026-12-22",
        "start_minute": 1380, "end_minute": 1440, "duration_slots": 2,
    }

    def setUp(self):
        temporary = TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        app.dependency_overrides[database_path] = lambda: Path(temporary.name) / "test.sqlite3"
        self.addCleanup(app.dependency_overrides.pop, database_path)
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
        app.dependency_overrides[database_path]().touch()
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
