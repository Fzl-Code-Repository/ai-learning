"""FastAPI 入口：/health、/chat、/chat/stream。

运行：uvicorn app.main:app --reload
"""

from __future__ import annotations

import asyncio
import logging
import time

from fastapi import FastAPI
from fastapi.responses import StreamingResponse

from app.agent.graph import run_agent
from app.config import settings
from app.memory.store import get_session_store
from app.observability import RequestLogMiddleware
from app.schemas import ChatRequest, ChatResponse, Citation

logging.basicConfig(level=settings.log_level, format="%(asctime)s %(levelname)s %(name)s %(message)s")

app = FastAPI(title="企业知识库 / 内部助手 Agent", version="0.1.0")
app.add_middleware(RequestLogMiddleware)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "app": settings.app_name, "llm_provider": settings.llm_provider}


def _chat(req: ChatRequest) -> ChatResponse:
    store = get_session_store()
    history = store.get_history(req.session_id)
    start = time.perf_counter()
    state = run_agent(
        message=req.message,
        session_id=req.session_id,
        user_id=req.user_id,
        user_role=req.user_role,
        history=history,
    )
    latency_ms = (time.perf_counter() - start) * 1000
    store.append(req.session_id, "user", req.message)
    store.append(req.session_id, "assistant", state["answer"])
    return ChatResponse(
        answer=state["answer"],
        session_id=req.session_id,
        intent=state["intent"],
        citations=[Citation(**{k: c[k] for k in ("doc_id", "title", "source", "snippet")}) for c in state.get("citations", [])],
        latency_ms=round(latency_ms, 1),
    )


@app.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest) -> ChatResponse:
    return _chat(req)


@app.post("/chat/stream")
async def chat_stream(req: ChatRequest) -> StreamingResponse:
    """流式接口占位：分块输出回复。真实 LLM 接入后改为逐 token 转发。"""
    result = _chat(req)

    async def gen():
        text = result.answer
        for i in range(0, len(text), 20):
            yield text[i : i + 20]
            await asyncio.sleep(0.01)

    return StreamingResponse(gen(), media_type="text/plain; charset=utf-8")
