# 합주 일정 조율기

React + Vite 프론트와 FastAPI 백엔드의 개발 환경입니다. 현재 화면은 연결 확인용이며, 멤버 입력과 시간 추천 화면은 아직 연결하지 않았습니다.

## 실행 (Windows PowerShell)

백엔드 터미널 (프로젝트 폴더에서 시작):

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload
```

프론트엔드 터미널 (프로젝트 폴더에서 새로 시작):

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

브라우저에서 http://127.0.0.1:5173 에 접속하고 **연결 확인**을 누릅니다. FastAPI 문서는 http://127.0.0.1:8000/docs 입니다.

## 구조

- `frontend/src/main.jsx`: 화면과 연결 버튼. 브라우저는 `/api/health`를 요청합니다.
- `frontend/vite.config.js`: 개발 중에만 `/api` 요청을 FastAPI에 전달합니다. 배포 시 별도 라우팅이 필요합니다.
- `backend/main.py`: 연결 확인 API.
- `backend/scheduler.py` / `test_scheduler.py`: 기본 환경을 설정하면서 복사한 기존 추천 함수와 테스트. 아직 API에는 연결하지 않았습니다.

백엔드 폴더에서 `.\.venv\Scripts\python.exe -m unittest -v`로 테스트를 실행합니다.
