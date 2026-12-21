import { BrowserRouter, Route, Routes } from 'react-router-dom'
import MainPage from './components/pages/MainPage.jsx'

export default function App() {
  // 주소에 맞는 페이지를 여기서 선택합니다. 화면 내용은 페이지 파일에 둡니다.
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<MainPage />} />
      </Routes>
    </BrowserRouter>
  )
}
