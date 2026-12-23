const STORAGE_KEY = 'rehearsal-planner-draft-v1'

function defaultDraft() {
  return {
    date: '',
    duration: 2,
    members: [
      { id: 1, name: '', times: [], unavailable: false },
      { id: 2, name: '', times: [], unavailable: false },
    ],
  }
}

function isValidDate(value) {
  if (value === '') return true
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  // 숫자 형식뿐 아니라 2월 30일처럼 존재하지 않는 날짜도 거절합니다.
  const parsedDate = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(parsedDate.getTime())
    && parsedDate.toISOString().slice(0, 10) === value
}

function isValidDraft(draft, timeSlots) {
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) return false
  if (!isValidDate(draft.date)) return false
  if (!Number.isInteger(draft.duration) || draft.duration < 1 || draft.duration > 4) return false
  if (!Array.isArray(draft.members) || draft.members.length < 1 || draft.members.length > 15) return false

  const validTimes = new Set(timeSlots)
  const memberIds = new Set()
  for (const member of draft.members) {
    if (!member || typeof member !== 'object' || Array.isArray(member)) return false
    if (!Number.isSafeInteger(member.id) || member.id < 1 || member.id > Number.MAX_SAFE_INTEGER - 16 || memberIds.has(member.id)) return false
    if (typeof member.name !== 'string' || member.name.length > 40) return false
    if (typeof member.unavailable !== 'boolean' || !Array.isArray(member.times)) return false

    const selectedTimes = new Set()
    for (const time of member.times) {
      if (!validTimes.has(time) || selectedTimes.has(time)) return false
      selectedTimes.add(time)
    }
    // 불가와 가능 시간의 동시 선택은 모순된 응답입니다.
    if (member.unavailable && member.times.length > 0) return false
    memberIds.add(member.id)
  }
  return true
}

export function loadPlannerDraft(timeSlots) {
  try {
    if (!Array.isArray(timeSlots)) return defaultDraft()
    const stored = sessionStorage.getItem(STORAGE_KEY)
    if (!stored) return defaultDraft()
    const draft = JSON.parse(stored)
    if (!isValidDraft(draft, timeSlots)) return defaultDraft()
    // 화면이 사용하는 값만 복원하여 저장 형식이 바뀌어도 불필요한 정보가 섞이지 않습니다.
    return {
      date: draft.date,
      duration: draft.duration,
      members: draft.members.map(member => ({
        id: member.id,
        name: member.name,
        times: [...member.times],
        unavailable: member.unavailable,
      })),
    }
  } catch {
    // 저장소 접근 실패 또는 손상된 JSON이 있어도 기본 화면은 열리게 합니다.
    return defaultDraft()
  }
}

export function savePlannerDraft(draft) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft))
    return true
  } catch {
    // 저장 차단 또는 용량 부족이어도 추천 기능 자체는 계속 사용할 수 있습니다.
    return false
  }
}
