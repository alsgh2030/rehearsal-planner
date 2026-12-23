const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '')

export async function apiRequest(path, options = {}) {
  // 학원 프로젝트처럼 API 주소를 한 곳에서 조립하고 FastAPI로 직접 요청합니다.
  const response = await fetch(API_BASE_URL + path, {
    ...options,
    signal: AbortSignal.timeout(8000),
  })
  const data = await response.json()
  if (!response.ok) {
    const message = typeof data.detail === 'string' ? data.detail : '입력값을 다시 확인해 주세요.'
    throw new Error(message)
  }
  return data
}
