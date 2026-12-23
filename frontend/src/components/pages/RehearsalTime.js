// 추천 API의 KST 날짜 문자열을 세션 작성 폼이 받는 분 단위로 변환합니다.
export function recommendationToDraft(slot) {
  const date = slot.start.slice(0, 10)
  const start = toMinute(slot.start)
  // 현재 MainPage는 하루 48칸만 입력 가능하므로 날짜가 바뀌는 종료는 다음 날 00:00뿐입니다.
  // 23:30~다음 날 00:00의 종료는 0이 아니라 1440분입니다.
  const end = slot.end.slice(0, 10) === date ? toMinute(slot.end) : 1440
  // 종료-시작으로 실제 길이를 구합니다. 백엔드는 30분 칸 개수로 받습니다.
  return { date, start, end, duration: (end - start) / 30 }
}

function toMinute(value) {
  const hours = Number(value.slice(11, 13))
  const minutes = Number(value.slice(14, 16))
  return hours * 60 + minutes
}

export function formatMinute(minute) {
  if (minute === 1440) return '다음 날 00:00'
  const hours = String(Math.floor(minute / 60)).padStart(2, '0')
  const minutes = String(minute % 60).padStart(2, '0')
  return hours + ':' + minutes
}
