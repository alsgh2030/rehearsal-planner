# 합주 일정 조율기

React + Vite 프론트와 FastAPI 백엔드의 개발 환경입니다. 현재 화면은 연결 확인용이며, 멤버 입력과 시간 추천 화면은 아직 연결하지 않았습니다.

## 실행 (Windows PowerShell)

백엔드 터미널 (프로젝트 폴더에서 시작):

```powershell
cd backend
conda activate fastapi
python -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

프론트엔드 터미널 (프로젝트 폴더에서 새로 시작):

```powershell
cd frontend
npm.cmd run dev
```

브라우저에서 http://127.0.0.1:5173 에 접속하고 **연결 확인**을 누릅니다. FastAPI 문서는 http://127.0.0.1:8000/docs 입니다.

## 처음 받아 실행하는 경우

- 백엔드: Conda `fastapi` 환경을 활성화한 뒤, 필요한 패키지가 없으면 `backend`에서 `python -m pip install -r requirements.txt`를 실행합니다.
- 프론트: `frontend`에서 `npm.cmd ci`를 한 번 실행합니다. `npm.cmd run lint`와 `npm.cmd run build`로 확인할 수 있습니다.

## 구조

- `frontend/src/main.jsx`: React와 공통 스타일을 불러오는 시작 파일.
- `frontend/src/App.jsx`: React Router에서 주소와 페이지를 연결합니다.
- `frontend/src/components/pages/MainPage.jsx`: 연결 확인 버튼이 FastAPI에 직접 요청하고 결과를 보여줍니다.
- `frontend/src/index.css`: Tailwind CSS 시작 파일.
frontend/vite.config.js: 프록시 없이 개발 화면을 127.0.0.1:5173에서 실행합니다.
frontend/.env.example: VITE_API_BASE_URL 예시입니다. 필요하면 frontend/.env로 복사해 주소를 바꾸고 Vite를 재시작하세요. 없으면 http://127.0.0.1:8000을 사용합니다.
backend/main.py: GET /api/health는 {"status":"ok"}를 반환합니다. 포트가 다른 프론트에서 응답을 읽도록 로컬 5173 출처에 CORS를 설정합니다.
- `backend/scheduler.py` / `test_scheduler.py`: 기본 환경을 설정하면서 복사한 기존 추천 함수와 테스트. 아직 API에는 연결하지 않았습니다.

백엔드 폴더에서 `python -m unittest -v`로 테스트를 실행합니다.
