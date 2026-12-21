import unittest
from datetime import datetime, timedelta, timezone

from scheduler import rank_slots


KST = timezone(timedelta(hours=9), "KST")


def kst(hour, minute=0, *, day=3):
    return datetime(2026, 6, day, hour, minute, tzinfo=KST)


class RankSlotsTests(unittest.TestCase):
    def test_requires_each_attendee_to_be_available_for_the_whole_window(self):
        availability = {
            "민지": {kst(18), kst(18, 30)},
            "준호": {kst(18), kst(19)},
            "서연": {kst(18, 30)},
        }

        self.assertEqual(rank_slots(availability), [
            {"start": kst(18), "end": kst(19), "attendees": ["민지"]},
        ])

    def test_sorts_by_attendee_count_then_start_time(self):
        availability = {
            "민지": {kst(18), kst(18, 30), kst(20), kst(20, 30), kst(22), kst(22, 30)},
            "준호": {kst(20), kst(20, 30)},
        }

        self.assertEqual(rank_slots(availability), [
            {"start": kst(20), "end": kst(21), "attendees": ["민지", "준호"]},
            {"start": kst(18), "end": kst(19), "attendees": ["민지"]},
            {"start": kst(22), "end": kst(23), "attendees": ["민지"]},
        ])

    def test_returns_empty_when_no_member_can_cover_a_window(self):
        self.assertEqual(rank_slots({
            "민지": {kst(18)},
            "준호": {kst(18, 30)},
        }), [])
        self.assertEqual(rank_slots({"서연": set()}), [])
        self.assertEqual(rank_slots({}), [])

    def test_supports_one_slot(self):
        self.assertEqual(rank_slots({"민지": {kst(18, 30)}}, duration_slots=1), [
            {"start": kst(18, 30), "end": kst(19), "attendees": ["민지"]},
        ])

    def test_supports_three_slots_across_midnight(self):
        availability = {
            "민지": {kst(23, 30), kst(0, day=4), kst(0, 30, day=4)},
            "준호": {kst(23, 30), kst(0, 30, day=4)},
        }

        self.assertEqual(rank_slots(availability, duration_slots=3), [
            {"start": kst(23, 30), "end": kst(1, day=4), "attendees": ["민지"]},
        ])

    def test_rejects_non_positive_duration(self):
        for duration_slots in (0, -1):
            with self.subTest(duration_slots=duration_slots):
                with self.assertRaises(ValueError):
                    rank_slots({}, duration_slots=duration_slots)
