from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from recommendations import router as recommendations_router
from sessions import router as sessions_router

app = FastAPI(title="합주 일정 조율기")
# 프론트(5173)와 백엔드(8000)의 출처가 달라 브라우저가 응답을 읽도록 허용합니다.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


app.include_router(recommendations_router)
app.include_router(sessions_router)


@app.get("/api/health")
def health():
    # 프론트가 이 응답을 받으면 FastAPI까지 연결된 것입니다.
    return {"status": "ok"}
