from fastapi import FastAPI

app = FastAPI(title="합주 일정 조율기")


@app.get("/api/health")
def health():
    # 프론트가 이 응답을 받으면 FastAPI까지 연결된 것입니다.
    return {"status": "ok"}
