import { useState } from 'react'
import { createRoot } from 'react-dom/client'

function App() {
  const [status, setStatus] = useState('아직 확인하지 않았습니다.')
  const [checking, setChecking] = useState(false)

  async function checkConnection() {
    setChecking(true)
    setStatus('확인 중…')
    try {
      // 상대 경로를 사용하면 개발 중에는 Vite가 FastAPI로 요청을 전달합니다.
      const response = await fetch('/api/health')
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
    <main>
      <h1>합주 일정 조율기</h1>
      <p>멤버들이 함께 합주할 수 있는 시간을 찾는 프로젝트입니다.</p>
      <button type="button" disabled={checking} onClick={checkConnection}>
        연결 확인
      </button>
      <p role="status">{status}</p>
    </main>
  )
}

createRoot(document.getElementById('root')).render(<App />)
