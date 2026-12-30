"""内部工具集：Agent 通过工具调用访问企业内部系统。

骨架阶段工单/假期为 mock 数据（标注示例）；真实接入时替换为
内部 API / MCP Server 调用，函数签名保持不变。
"""

from __future__ import annotations

from app.rag.mock_impl import get_pipeline

# 示例 mock 数据
_MOCK_TICKETS = {
    "T1001": {"status": "处理中", "title": "笔记本无法开机（示例）", "owner": "IT 支持组"},
    "T1002": {"status": "已完成", "title": "VPN 账号开通（示例）", "owner": "网络组"},
}
_MOCK_LEAVE = {
    "demo-user": {"annual_leave_remaining": 6.5, "sick_leave_used": 1},
}


def search_documents(query: str, user_role: str = "employee", top_k: int = 3) -> list[dict]:
    """在企业知识库中检索文档，返回带来源的片段（权限感知）。"""
    hits = get_pipeline().search(query, user_role=user_role, top_k=top_k)
    return [
        {
            "doc_id": h.chunk.doc_id,
            "title": h.chunk.title,
            "source": h.chunk.source,
            "snippet": h.chunk.text,
            "score": round(h.score, 4),
        }
        for h in hits
    ]


def query_ticket(ticket_id: str) -> dict:
    """查询内部工单状态（mock 示例数据）。"""
    ticket = _MOCK_TICKETS.get(ticket_id.upper())
    if ticket is None:
        return {"found": False, "ticket_id": ticket_id, "message": "未找到该工单（示例数据）"}
    return {"found": True, "ticket_id": ticket_id.upper(), **ticket}


def query_leave_balance(user_id: str) -> dict:
    """查询假期余额（mock 示例数据）。"""
    leave = _MOCK_LEAVE.get(user_id)
    if leave is None:
        return {"found": False, "user_id": user_id, "message": "未找到该用户假期信息（示例数据）"}
    return {"found": True, "user_id": user_id, **leave}
