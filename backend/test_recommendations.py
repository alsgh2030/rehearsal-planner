import unittest

from fastapi.testclient import TestClient

from main import app

URL = "/api/rehearsals/recommendations"


def member(name, *times):
    return {
        "name": name,
        "available_slots": [f"2026-12-22T{time}:00+09:00" for time in times],
    }


class RecommendationApiTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def suggest(self, members, duration_slots=2):
        return self.client.post(URL, json={"members": members, "duration_slots": duration_slots})

    def test_full_band_before_partial_and_not_between_different_members(self):
        response = self.suggest([
            member("베이스", "19:00", "19:30", "20:00"),
            member("드럼", "19:00", "19:30"),
        ])
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {
            "member_count": 2,
            "recommendations": [
                {"start": "2026-12-22T19:00:00+09:00",
                 "end": "2026-12-22T20:00:00+09:00",
                 "attendees": ["베이스", "드럼"]},
                {"start": "2026-12-22T19:30:00+09:00",
                 "end": "2026-12-22T20:30:00+09:00",
                 "attendees": ["베이스"]},
            ],
        })

    def test_empty_and_disjoint_availability(self):
        response = self.suggest([member("베이스", "19:00"), member("드럼", "19:30"), member("피아노")])
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"member_count": 3, "recommendations": []})

    def test_invalid_names_and_member_count(self):
        for members in ([], [member(" ")], [member("Kim"), member(" kim ")], [member(str(i)) for i in range(16)]):
            with self.subTest(members=members):
                self.assertEqual(self.suggest(members).status_code, 422)

    def test_duration_is_a_bounded_integer(self):
        for duration in (0, 9, 2.0, "2", True):
            with self.subTest(duration=duration):
                self.assertEqual(self.suggest([member("베이스", "19:00")], duration).status_code, 422)

    def test_only_kst_and_aligned_slots(self):
        for slot in ("2026-02-30T19:00+09:00", "2026-12-22T19:00", "2026-12-22T10:00Z",
                     "2026-12-22T19:15+09:00", "2026-12-22T19:30:01+09:00"):
            with self.subTest(slot=slot):
                self.assertEqual(self.suggest([{"name": "베이스", "available_slots": [slot]}]).status_code, 422)

    def test_midnight_and_duplicate_slots(self):
        times = ["2026-12-22T23:30+09:00", "2026-12-23T00:00+09:00", "2026-12-23T00:00+09:00"]
        response = self.suggest([{"name": "베이스", "available_slots": times}])
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["recommendations"][0]["end"], "2026-12-23T00:30:00+09:00")
        self.assertEqual(len(response.json()["recommendations"]), 1)
