# 합주 일정 조율기

React + Vite 프론트와 FastAPI 백엔드의 개발 환경입니다. 합주 날짜와 멤버별 가능 시간을 입력하면, 합주 시간 내내 참석할 수 있는 멤버를 계산해 추천합니다.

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

브라우저에서 http://127.0.0.1:5173 에 접속하고 날짜를 고르고 멤버 이름 및 가능한 30분 칸을 입력한 다음 **합주 시간 추천**을 누릅니다. FastAPI 문서는 http://127.0.0.1:8000/docs 입니다.

## 처음 받아 실행하는 경우

- 백엔드: Conda `fastapi` 환경을 활성화한 뒤, 필요한 패키지가 없으면 `backend`에서 `python -m pip install -r requirements.txt`를 실행합니다.
- 프론트: `frontend`에서 `npm.cmd ci`를 한 번 실행합니다. `npm.cmd run lint`와 `npm.cmd run build`로 확인할 수 있습니다.

## 구조

- `frontend/src/main.jsx`: React와 공통 스타일을 불러오는 시작 파일.
- `frontend/src/App.jsx`: React Router에서 주소와 페이지를 연결합니다.
- `frontend/src/components/pages/MainPage.jsx`: 가능 시간 입력을 받고 FastAPI에 추천을 요청합니다.
- `frontend/src/index.css`: Tailwind CSS 시작 파일.
frontend/vite.config.js: 프록시 없이 개발 화면을 127.0.0.1:5173에서 실행합니다.
frontend/.env.example: VITE_API_BASE_URL 예시입니다. 필요하면 frontend/.env로 복사해 주소를 바꾸고 Vite를 재시작하세요. 없으면 http://127.0.0.1:8000을 사용합니다.
backend/main.py: GET /api/health는 {"status":"ok"}를 반환합니다. 포트가 다른 프론트에서 응답을 읽도록 로컬 5173 출처에 CORS를 설정합니다.
- `backend/scheduler.py` / `test_scheduler.py`: 기본 환경을 설정하면서 복사한 기존 추천 함수와 테스트. `recommendations.py`가 KST 입력을 검증하고 호출합니다.

백엔드 폴더에서 `python -m unittest -v`로 테스트를 실행합니다.

## 일정 만들기와 링크 조회

1. 첫 화면에서 **공유할 합주 일정 만들기**를 누릅니다.
2. 제목, 날짜, 후보 시간 범위, 합주 길이를 정하고 저장합니다.
3. 일정 링크를 새 탭에서 열면 같은 일정이 표시됩니다. 로컬 주소는 다른 기기에서 열 수 없으므로 실제 공유는 배포 이후에 가능합니다.

FastAPI가 `POST /api/rehearsals/sessions`로 일정을 만들어 SQLite 파일에 저장하고, `GET /api/rehearsals/sessions/{id}`로 조회합니다. DB 파일은 Git에 올리지 않습니다. 현재 링크에는 제목과 일정만 표시되므로 개인정보를 제목에 넣지 마세요.

## 첫 MVP의 범위

- 화면에서는 한 날짜의 18:00~23:30 시작 칸을 선택합니다. 마지막 칸은 다음 날 00:00에 끝납니다.
- 전원 가능이 먼저 표시되고, 동률이면 이른 후보가 먼저 표시됩니다. 멤버 명단은 입력 순서를 유지합니다.
- 공유할 일정 정보는 저장하지만, 링크에서 각 멤버의 응답을 받거나 추천 결과를 저장하는 기능은 아직 없습니다. 로그인과 배포는 포함하지 않습니다.
- API 테스트를 추가하려면 backend에서 `python -m pip install -r requirements-dev.txt`를 한 번 실행합니다.
