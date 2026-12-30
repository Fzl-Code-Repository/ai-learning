from fastapi.testclient import TestClient

from app.main import app
from app.memory.store import InMemorySessionStore

client = TestClient(app)


def test_store_roundtrip():
    store = InMemorySessionStore(max_turns=4)
    store.append("s1", "user", "第一问")
    store.append("s1", "assistant", "第一答")
    history = store.get_history("s1")
    assert [h["content"] for h in history] == ["第一问", "第一答"]
    assert store.get_history("unknown") == []


def test_multi_turn_chat_uses_history():
    client.post("/chat", json={"message": "报销标准是什么？", "session_id": "t-multi"})
    resp = client.post("/chat", json={"message": "那住宿呢？", "session_id": "t-multi"})
    assert "报销标准是什么" in resp.json()["answer"]
