import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// main.jsx는 React를 HTML의 root 요소에 붙이는 역할만 합니다.
createRoot(document.getElementById('root')).render(<App />)
