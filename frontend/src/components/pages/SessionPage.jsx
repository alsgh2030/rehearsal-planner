import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { apiRequest } from '../../lib/apiClient.js'
import { formatMinute } from './RehearsalTime.js'

export default function SessionPage() {
  const { id } = useParams()
  // 링크마다 컴포넌트를 새로 열어 직전 일정이 잠깐 보이지 않게 합니다.
  return <SessionDetail key={id} id={id} />
}

function SessionDetail({ id }) {
  const [session, setSession] = useState(null)
  const [error, setError] = useState('')
  const [copyStatus, setCopyStatus] = useState('')
  const url = window.location.origin + '/rehearsals/' + id

  useEffect(() => {
    let active = true
    apiRequest('/api/rehearsals/sessions/' + encodeURIComponent(id))
      .then(data => { if (active) setSession(data) })
      .catch(requestError => {
        if (active) setError(requestError instanceof TypeError || requestError.name === 'TimeoutError'
          ? 'FastAPI 연결을 확인해 주세요.'
          : requestError.message)
      })
    return () => { active = false }
  }, [id])

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setCopyStatus('링크를 복사했어요.')
    } catch {
      setCopyStatus('자동 복사가 안 됐어요. 위의 주소를 직접 복사해 주세요.')
    }
  }

  return (
    <main className="mx-auto max-w-xl px-6 py-10">
      <Link to="/" className="underline">추천 화면으로</Link>
      {error && <p role="alert" className="mt-4 text-red-700">{error}</p>}
      {!session && !error && <p role="status" className="mt-4">일정 불러오는 중…</p>}
      {session && (
        <>
          <h1 className="mt-3 break-words text-3xl font-bold">{session.title}</h1>
          <p className="mt-3">{session.date} · {formatMinute(session.start_minute)} ~ {formatMinute(session.end_minute)} (KST)</p>
          <p className="mt-1">합주 길이: {session.duration_slots * 30}분</p>
          <label className="mt-6 grid gap-1">일정 링크
            <input readOnly value={url} className="w-full rounded border p-2" onFocus={event => event.target.select()} />
          </label>
          <button onClick={copyLink} className="mt-3 rounded border px-3 py-2">링크 복사</button>
          <p role="status" className="mt-1 text-sm">{copyStatus}</p>
          <p className="mt-4 text-sm text-slate-700">지금은 일정 조회용입니다. 다른 기기에서 열려면 배포가 필요합니다.</p>
        </>
      )}
    </main>
  )
}
