"""LangGraph Agent 图：route →（条件边）→ tool → generate。

骨架阶段 route 用关键词规则判定意图，generate 用 mock LLM 拼装
工具/检索结果。接入真实 LLM 后，route 换成模型意图识别或
function calling，generate 换成模型基于上下文生成，图结构不变。
"""

from __future__ import annotations

import re

from langgraph.graph import END, StateGraph

from app.agent.state import AgentState
from app.llm import get_llm
from app.tools.internal import query_leave_balance, query_ticket, search_documents


def route_node(state: AgentState) -> AgentState:
    """意图识别：决定走哪个工具，或直接闲聊回复。"""
    msg = state["message"]
    if re.search(r"[Tt]\d{3,}", msg) or "工单" in msg:
        intent = "ticket"
    elif any(k in msg for k in ("假期余额", "还剩多少假", "年假余额", "剩余假期")):
        intent = "leave"
    elif msg.strip() in ("你好", "hi", "hello", "您好"):
        intent = "chat"
    else:
        intent = "knowledge"
    return {"intent": intent}


def _route_decision(state: AgentState) -> str:
    return "generate" if state["intent"] == "chat" else "tool"


def tool_node(state: AgentState) -> AgentState:
    """工具调用节点：按意图分发到内部工具。"""
    intent = state["intent"]
    if intent == "ticket":
        match = re.search(r"[Tt]\d{3,}", state["message"])
        result = query_ticket(match.group(0)) if match else {"found": False, "message": "请提供工单号，如 T1001"}
        return {"tool_result": result, "citations": []}
    if intent == "leave":
        return {"tool_result": query_leave_balance(state.get("user_id", "demo-user")), "citations": []}
    hits = search_documents(state["message"], user_role=state.get("user_role", "employee"))
    return {"tool_result": {"hits": hits}, "citations": hits}


def generate_node(state: AgentState) -> AgentState:
    """生成回复：骨架阶段把工具/检索结果拼成可读文本（mock LLM）。"""
    intent = state["intent"]
    history = state.get("history", [])
    prefix = ""
    if history:
        last_user = next((h["content"] for h in reversed(history) if h["role"] == "user"), "")
        if last_user:
            prefix = f"（结合你上一轮的问题「{last_user}」）"

    if intent == "chat":
        text = "你好，我是企业内部助手，可以帮你查制度文档、工单状态和假期余额。"
    elif intent == "ticket":
        r = state.get("tool_result", {})
        text = (
            f"工单 {r.get('ticket_id')} 状态：{r.get('status')}，标题：{r.get('title')}，处理方：{r.get('owner')}。"
            if r.get("found")
            else r.get("message", "未找到该工单。")
        )
    elif intent == "leave":
        r = state.get("tool_result", {})
        text = (
            f"你当前剩余年假 {r.get('annual_leave_remaining')} 天，本年已用病假 {r.get('sick_leave_used')} 天（示例数据）。"
            if r.get("found")
            else r.get("message", "未找到假期信息。")
        )
    else:
        hits = state.get("citations", [])
        if hits:
            lines = [f"根据《{h['title']}》：{h['snippet']}" for h in hits]
            text = "\n".join(lines)
        else:
            text = "知识库中未检索到相关内容（或该内容对你的角色不可见），建议换个问法或联系对应部门。"

    return {"answer": get_llm().generate(prefix + text)}


def build_graph():
    graph = StateGraph(AgentState)
    graph.add_node("route", route_node)
    graph.add_node("tool", tool_node)
    graph.add_node("generate", generate_node)
    graph.set_entry_point("route")
    graph.add_conditional_edges("route", _route_decision, {"tool": "tool", "generate": "generate"})
    graph.add_edge("tool", "generate")
    graph.add_edge("generate", END)
    return graph.compile()


_agent = build_graph()


def run_agent(message: str, session_id: str, user_id: str, user_role: str, history: list[dict]) -> AgentState:
    """同步执行一轮 Agent，返回最终状态。"""
    return _agent.invoke(
        {
            "message": message,
            "session_id": session_id,
            "user_id": user_id,
            "user_role": user_role,
            "history": history,
        }
    )
