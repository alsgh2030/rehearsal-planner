from datetime import timedelta


def rank_slots(availability, duration_slots=2):
    """멤버별 KST 시작 시각 집합에서 합주 후보를 찾아 순위를 매깁니다.

    duration_slots는 양의 정수입니다. 각 후보는 start, end, attendees를
    담은 딕셔너리이며, 참석자 이름은 입력 멤버 순서를 따릅니다.
    """
    if duration_slots < 1:
        # 길이가 0이면 확인할 칸이 없어 모든 멤버가 참석 가능한 것으로 처리됩니다.
        raise ValueError("duration_slots는 1 이상이어야 합니다.")

    slot_length = timedelta(minutes=30)
    candidate_starts = set()
    for member_slots in availability.values():
        # 첫 칸에 가능한 멤버가 있어야 하며, 같은 시작 시각은 한 번만 검사합니다.
        candidate_starts.update(member_slots)

    ranked_slots = []
    for start in candidate_starts:
        required_slots = []
        for slot_index in range(duration_slots):
            # 중간에 빈 칸이 있는지도 확인할 수 있도록 필요한 시작 시각을 모두 구합니다.
            required_slots.append(start + slot_index * slot_length)

        attendees = []
        for member_name, member_slots in availability.items():
            can_attend = True
            for required_slot in required_slots:
                if required_slot not in member_slots:
                    # 한 칸이라도 빠지면 이 멤버는 합주 시간 전체에 참석할 수 없습니다.
                    can_attend = False
                    break
            if can_attend:
                attendees.append(member_name)

        # 여러 멤버의 가능한 칸을 이어 붙여도 한 명이 전부 참석하지 못하면 제외합니다.
        if attendees:
            ranked_slots.append({
                "start": start,
                # 종료 시각은 마지막 30분 칸이 끝나는 시각입니다.
                "end": start + duration_slots * slot_length,
                "attendees": attendees,
            })

    # 인원수에 음수를 붙여 내림차순으로, 같은 인원수에서는 이른 시작부터 정렬합니다.
    ranked_slots.sort(key=lambda slot: (-len(slot["attendees"]), slot["start"]))
    return ranked_slots
