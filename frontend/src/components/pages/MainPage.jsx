import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiRequest } from '../../lib/apiClient.js'

const eveningSlots = [
  '18:00', '18:30', '19:00', '19:30', '20:00', '20:30',
  '21:00', '21:30', '22:00', '22:30', '23:00', '23:30',
]

function formatSlot(start, end) {
  const startTime = start.slice(11, 16)
  const endTime = end.slice(11, 16)
  // 마지막 칸이 자정을 넘으면 종료 시각을 그날의 00:00으로 오해하지 않게 표시합니다.
  const nextDay = start.slice(0, 10) !== end.slice(0, 10)
  return startTime + '–' + (nextDay ? '다음 날 ' : '') + endTime
}

export default function MainPage() {
  const nextId = useRef(3)
  const [date, setDate] = useState('')
  const [duration, setDuration] = useState(2)
  const [members, setMembers] = useState([
    { id: 1, name: '', times: [] },
    { id: 2, name: '', times: [] },
  ])
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')

  function clearResult() {
    // 입력을 수정하면 이전 조건으로 만든 추천 결과를 더 이상 보여주지 않습니다.
    setResult(null)
    setError('')
  }

  function updateMember(id, change) {
    clearResult()
    setMembers(previous => previous.map(member => member.id === id ? change(member) : member))
  }

  function addMember() {
    clearResult()
    const id = nextId.current++
    setMembers(previous => [...previous, { id, name: '', times: [] }])
  }

  function toggleTime(id, time) {
    updateMember(id, member => {
      let times
      if (member.times.includes(time)) {
        times = member.times.filter(checked => checked !== time)
      } else {
        times = [...member.times, time]
      }
      return { ...member, times }
    })
  }

  async function recommend(event) {
    event.preventDefault()
    clearResult()
    setLoading(true)

    const payload = {
      duration_slots: duration,
      members: members.map(member => ({
        name: member.name.trim(),
        // 브라우저의 현재 시간대와 관계없이 사용자가 고른 칸을 KST로 보냅니다.
        available_slots: member.times.map(time => date + 'T' + time + ':00+09:00'),
      })),
    }

    try {
      const data = await apiRequest('/api/rehearsals/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      setResult(data)
    } catch (requestError) {
      const message = requestError instanceof TypeError || requestError.name === 'TimeoutError'
        ? 'FastAPI 연결을 확인해 주세요.'
        : requestError.message
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="text-3xl font-bold">합주 일정 조율기</h1>
      <p className="mt-2 text-slate-700">날짜를 정하고 멤버별로 가능한 저녁 시간을 체크하세요. 모든 시간은 한국 시간입니다.</p>

      <Link to="/rehearsals/new" className="mt-4 inline-block rounded border px-3 py-2">공유할 합주 일정 만들기</Link>

      <form onSubmit={recommend} className="mt-6">
        <fieldset disabled={loading} className="space-y-4">
          <div className="flex flex-wrap gap-4">
            <label className="grid gap-1">합주 날짜
              <input required type="date" value={date} className="rounded border p-2"
                onChange={event => { setDate(event.target.value); clearResult() }} />
            </label>
            <label className="grid gap-1">합주 길이
              <select value={duration} className="rounded border p-2"
                onChange={event => { setDuration(Number(event.target.value)); clearResult() }}>
                <option value={2}>60분</option>
                <option value={3}>90분</option>
                <option value={4}>120분</option>
              </select>
            </label>
          </div>

          {members.map((member, index) => (
            <fieldset key={member.id} className="rounded-lg border border-slate-300 p-3">
              <legend className="px-1">멤버 {index + 1}</legend>
              <div className="mb-3 flex flex-wrap items-end gap-2">
                <label className="grid gap-1">이름
                  <input required maxLength={40} value={member.name} className="rounded border px-2 py-1"
                    onChange={event => updateMember(member.id, current => ({ ...current, name: event.target.value }))} />
                </label>
                {members.length > 1 && <button type="button" className="rounded border px-2 py-1"
                  onClick={() => { setMembers(previous => previous.filter(item => item.id !== member.id)); clearResult() }}>삭제</button>}
              </div>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {eveningSlots.map(time => (
                  <label key={time} className="flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-sm">
                    <input type="checkbox" checked={member.times.includes(time)} onChange={() => toggleTime(member.id, time)} />
                    {time}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}

          <div className="flex gap-3">
            <button type="button" disabled={members.length >= 15} onClick={addMember} className="rounded border px-3 py-2 disabled:opacity-50">멤버 추가</button>
            <button type="submit" className="rounded bg-slate-900 px-3 py-2 text-white">
              {loading ? '추천 중…' : '합주 시간 추천'}
            </button>
          </div>
        </fieldset>
      </form>

      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      {result && (
        <section aria-live="polite" className="mt-6">
          <h2 className="text-xl font-semibold">추천 시간</h2>
          {result.recommendations.length === 0 && <p>선택한 길이를 끝까지 채울 수 있는 시간이 없어요.</p>}
          <ul className="mt-2 space-y-2">
            {result.recommendations.map(slot => (
              <li key={slot.start} className="rounded border border-slate-200 p-3">
                <strong>{formatSlot(slot.start, slot.end)}</strong>
                {' · '}{slot.attendees.length === result.member_count ? '전원 가능' : slot.attendees.length + '/' + result.member_count + '명 가능'}
                <p className="text-sm text-slate-700">{slot.attendees.join(', ')}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}
