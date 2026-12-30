"""多轮记忆：会话状态存储接口 + 内存实现。

真实部署可换 Redis / 数据库实现同一接口；长对话还需做
历史摘要压缩，避免上下文无限增长（路线图事项）。
"""

from __future__ import annotations

from typing import Protocol


class SessionStore(Protocol):
    def get_history(self, session_id: str) -> list[dict]: ...

    def append(self, session_id: str, role: str, content: str) -> None: ...


class InMemorySessionStore:
    def __init__(self, max_turns: int = 20) -> None:
        self._data: dict[str, list[dict]] = {}
        self.max_turns = max_turns

    def get_history(self, session_id: str) -> list[dict]:
        return list(self._data.get(session_id, []))

    def append(self, session_id: str, role: str, content: str) -> None:
        history = self._data.setdefault(session_id, [])
        history.append({"role": role, "content": content})
        # 只保留最近 max_turns 条，控制上下文长度
        del history[: max(0, len(history) - self.max_turns)]


_store = InMemorySessionStore()


def get_session_store() -> InMemorySessionStore:
    return _store
