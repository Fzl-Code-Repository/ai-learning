from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health():
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"
    assert "x-latency-ms" in resp.headers


def test_chat_knowledge_with_citations():
    resp = client.post(
        "/chat",
        json={"message": "报销要在多久内提交？", "session_id": "t-kb", "user_role": "employee"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["intent"] == "knowledge"
    assert body["citations"], "知识问答应带引用来源"
    assert "30 天" in body["answer"]


def test_chat_stream():
    resp = client.post("/chat/stream", json={"message": "你好", "session_id": "t-stream"})
    assert resp.status_code == 200
    assert "内部助手" in resp.text
