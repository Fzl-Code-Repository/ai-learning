"""Agent 状态定义：LangGraph 图中流转的共享状态。"""

from __future__ import annotations

from typing import TypedDict


class AgentState(TypedDict, total=False):
    message: str          # 用户本轮消息
    session_id: str
    user_id: str
    user_role: str        # 权限感知检索用
    history: list[dict]   # 多轮记忆（进入图前注入）
    intent: str           # route 节点判定：knowledge / ticket / leave / chat
    tool_result: dict     # 工具节点产出
    citations: list[dict] # 知识检索引用来源
    answer: str           # generate 节点产出的最终回复
