from datetime import datetime, timedelta

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from scheduler import rank_slots

router = APIRouter(prefix="/api/rehearsals", tags=["합주"])


class MemberAvailability(BaseModel):
    name: str = Field(max_length=40)
    available_slots: list[str] = Field(max_length=96)


class RecommendationRequest(BaseModel):
    duration_slots: int = Field(default=2, strict=True, ge=1, le=8)
    members: list[MemberAvailability] = Field(min_length=1, max_length=15)


def parse_slot(value: str) -> datetime:
    try:
        slot = datetime.fromisoformat(value)
    except ValueError:
        raise HTTPException(422, "가능 시간에 올바르지 않은 날짜나 시각이 있어요.") from None

    # 두 사람이 같은 칸을 비교하려면 같은 시간대와 같은 30분 단위를 써야 합니다.
    if not value.endswith("+09:00") or slot.utcoffset() != timedelta(hours=9):
        raise HTTPException(422, "가능 시간은 KST(+09:00)로 입력해 주세요.")
    if slot.minute not in (0, 30) or slot.second or slot.microsecond:
        raise HTTPException(422, "시각은 매시 00분 또는 30분으로 입력해 주세요.")
    return slot


@router.post("/recommendations")
def recommend_rehearsals(request: RecommendationRequest):
    availability = {}
    seen_names = set()

    for member in request.members:
        name = member.name.strip()
        if not name:
            raise HTTPException(422, "멤버 이름을 입력해 주세요.")
        # 이름을 키로 쓰므로 중복을 그냥 허용하면 먼저 입력한 멤버의 시간이 덮어써집니다.
        if name.casefold() in seen_names:
            raise HTTPException(422, f"멤버 이름이 중복됐어요: {name}")
        seen_names.add(name.casefold())
        availability[name] = {parse_slot(value) for value in member.available_slots}

    return {
        "member_count": len(availability),
        "recommendations": rank_slots(availability, request.duration_slots),
    }
