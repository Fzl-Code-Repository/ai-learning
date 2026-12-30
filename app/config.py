"""应用配置：全部来自环境变量，默认 mock 模式，无 API Key 也能跑通。

真实 LLM 接入时设置 LLM_PROVIDER=openai（或其它）与对应 API Key，
app/llm.py 里的工厂函数会切换实现，业务代码无需改动。
"""

from __future__ import annotations

import os
from dataclasses import dataclass

from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class Settings:
    """运行配置。frozen 避免运行期被意外改写。"""

    app_name: str = os.getenv("APP_NAME", "enterprise-kb-agent")
    llm_provider: str = os.getenv("LLM_PROVIDER", "mock")
    llm_model: str = os.getenv("LLM_MODEL", "")
    llm_api_key: str = os.getenv("LLM_API_KEY", "")
    log_level: str = os.getenv("LOG_LEVEL", "INFO")


settings = Settings()
