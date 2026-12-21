export function formatMinute(minute) {
  if (minute === 1440) return '다음 날 00:00'
  const hours = String(Math.floor(minute / 60)).padStart(2, '0')
  const minutes = String(minute % 60).padStart(2, '0')
  return hours + ':' + minutes
}
