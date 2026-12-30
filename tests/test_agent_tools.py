from fastapi.testclient import TestClient

from app.main import app
from app.tools.internal import query_leave_balance, query_ticket

client = TestClient(app)


def test_ticket_tool_via_chat():
    resp = client.post("/chat", json={"message": "帮我查一下工单 T1001 的状态", "session_id": "t-ticket"})
    body = resp.json()
    assert body["intent"] == "ticket"
    assert "处理中" in body["answer"]


def test_leave_tool_via_chat():
    resp = client.post("/chat", json={"message": "我还剩多少假期余额？", "session_id": "t-leave"})
    body = resp.json()
    assert body["intent"] == "leave"
    assert "年假" in body["answer"]


def test_tools_directly():
    assert query_ticket("T1002")["status"] == "已完成"
    assert query_ticket("T9999")["found"] is False
    assert query_leave_balance("demo-user")["found"] is True
