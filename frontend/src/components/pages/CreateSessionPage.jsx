import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiRequest } from '../../lib/apiClient.js'
import { formatMinute } from './RehearsalTime.js'

const timeOptions = Array.from({ length: 49 }, (_, index) => index * 30)

export default function CreateSessionPage() {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [start, setStart] = useState(18 * 60)
  const [end, setEnd] = useState(22 * 60)
  const [duration, setDuration] = useState(2)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function createSession(event) {
    event.preventDefault()
    if (!title.trim() || end - start < duration * 30) {
      setError(!title.trim() ? '일정 이름을 입력해 주세요.' : '후보 시간 범위가 합주 길이보다 짧아요.')
      return
    }

    setError('')
    setLoading(true)
    try {
      // 브라우저 시간대로 변환하지 않고 날짜와 그날의 KST 시각을 따로 보냅니다.
      const session = await apiRequest('/api/rehearsals/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title, date, start_minute: start, end_minute: end, duration_slots: duration,
        }),
      })
      navigate('/rehearsals/' + session.id)
    } catch (requestError) {
      setError(requestError instanceof TypeError || requestError.name === 'TimeoutError'
        ? 'FastAPI 연결을 확인해 주세요.'
        : requestError.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="mx-auto max-w-xl px-6 py-10">
      <Link to="/" className="underline">추천 화면으로</Link>
      <h1 className="mt-3 text-3xl font-bold">합주 일정 만들기</h1>
      <p className="mt-2 text-slate-700">합주할 날짜와 가능한 시간 범위를 정하세요. 모든 시간은 한국 시간입니다.</p>
      <form onSubmit={createSession} className="mt-6">
        <fieldset disabled={loading} className="grid gap-4">
          <label className="grid gap-1">일정 이름
            <input required maxLength={80} value={title} className="rounded border p-2"
              onChange={event => setTitle(event.target.value)} />
          </label>
          <label className="grid gap-1">합주 날짜
            <input required type="date" value={date} className="rounded border p-2"
              onChange={event => setDate(event.target.value)} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1">후보 시작
              <select value={start} className="rounded border p-2" onChange={event => setStart(Number(event.target.value))}>
                {timeOptions.slice(0, -1).map(minute => <option key={minute} value={minute}>{formatMinute(minute)}</option>)}
              </select>
            </label>
            <label className="grid gap-1">후보 종료
              <select value={end} className="rounded border p-2" onChange={event => setEnd(Number(event.target.value))}>
                {timeOptions.slice(1).map(minute => <option key={minute} value={minute}>{formatMinute(minute)}</option>)}
              </select>
            </label>
          </div>
          <label className="grid gap-1">합주 길이
            <select value={duration} className="rounded border p-2" onChange={event => setDuration(Number(event.target.value))}>
              {[2, 3, 4].map(slots => <option key={slots} value={slots}>{slots * 30}분</option>)}
            </select>
          </label>
          <button className="rounded bg-slate-900 px-3 py-2 text-white disabled:opacity-50">
            {loading ? '저장 중…' : '일정 저장'}
          </button>
        </fieldset>
      </form>
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
    </main>
  )
}
