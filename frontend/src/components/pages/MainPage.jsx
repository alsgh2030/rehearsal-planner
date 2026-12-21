import { useState } from 'react'

// VITE_ 변수는 프론트에서 사용할 백엔드 주소입니다. 없으면 로컬 주소를 사용합니다.
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')

export default function MainPage() {
  const [status, setStatus] = useState('아직 확인하지 않았습니다.')
  const [checking, setChecking] = useState(false)

  async function checkConnection() {
    setChecking(true)
    setStatus('확인 중…')
    try {
      // 백엔드 주소와 경로를 합쳐 브라우저에서 FastAPI로 직접 요청합니다.
      const response = await fetch(`${API_BASE_URL}/api/health`)
      if (!response.ok) throw new Error('HTTP 요청 실패')
      const data = await response.json()
      if (data.status !== 'ok') throw new Error('예상과 다른 응답')
      setStatus('FastAPI 연결 성공')
    } catch {
      setStatus('연결 실패: FastAPI 서버가 실행 중인지 확인해 주세요.')
    } finally {
      setChecking(false)
    }
  }

  return (
    <main className="mx-auto max-w-xl px-6 py-14">
      <h1 className="mb-3 text-3xl font-bold">합주 일정 조율기</h1>
      <p>멤버들이 함께 합주할 수 있는 시간을 찾는 프로젝트입니다.</p>
      <button className="mt-5 rounded bg-slate-900 px-4 py-2 text-white disabled:opacity-60" type="button" disabled={checking} onClick={checkConnection}>
        연결 확인
      </button>
      <p className="mt-3 text-sm text-slate-600" role="status">{status}</p>
    </main>
  )
}
