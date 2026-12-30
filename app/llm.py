"""LLM 抽象层：默认 MockLLM，保证无 API Key 也能跑通全链路。

接入真实模型时新增一个实现（如 OpenAIChatLLM），在 get_llm() 里
按 settings.llm_provider 切换即可，上层 Agent 代码不感知差异。
"""

from __future__ import annotations

from typing import Protocol

from app.config import settings


class ChatLLM(Protocol):
    """最小聊天接口：输入上下文文本，输出回复文本。"""

    def generate(self, prompt: str) -> str: ...


class MockLLM:
    """本地 mock：把检索/工具结果拼成可读回复，行为确定、便于测试。"""

    def generate(self, prompt: str) -> str:
        return prompt


def get_llm() -> ChatLLM:
    if settings.llm_provider == "mock":
        return MockLLM()
    # TODO: 接入真实 LLM（OpenAI / 通义 / DeepSeek 等），
    # 需要 LLM_API_KEY 与 LLM_MODEL，见 .env.example。
    raise NotImplementedError(
        f"LLM_PROVIDER={settings.llm_provider} 尚未接入，请先用 mock 或实现对应客户端"
    )
