"""API 请求 / 响应模型（Pydantic）。"""

from __future__ import annotations

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, description="用户消息")
    session_id: str = Field(default="default", description="会话 ID，用于多轮记忆")
    user_role: str = Field(default="employee", description="用户角色，用于权限感知检索")
    user_id: str = Field(default="demo-user", description="用户 ID（示例）")


class Citation(BaseModel):
    doc_id: str
    title: str
    source: str
    snippet: str


class ChatResponse(BaseModel):
    answer: str
    session_id: str
    intent: str
    citations: list[Citation] = []
    latency_ms: float
