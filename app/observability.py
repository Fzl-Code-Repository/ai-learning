"""可观测性：结构化请求日志 + 耗时统计中间件。

后续可把日志接入 LangSmith / OpenTelemetry 做链路追踪，
并把耗时、token 用量、工具调用次数打到监控系统。
"""

from __future__ import annotations

import logging
import time
import uuid

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

logger = logging.getLogger("app.request")


class RequestLogMiddleware(BaseHTTPMiddleware):
    """为每个请求生成 request_id，记录方法、路径、状态码与耗时。"""

    async def dispatch(self, request: Request, call_next) -> Response:  # type: ignore[override]
        request_id = uuid.uuid4().hex[:12]
        start = time.perf_counter()
        response = await call_next(request)
        latency_ms = (time.perf_counter() - start) * 1000
        response.headers["X-Request-Id"] = request_id
        response.headers["X-Latency-Ms"] = f"{latency_ms:.1f}"
        logger.info(
            "request_id=%s method=%s path=%s status=%s latency_ms=%.1f",
            request_id,
            request.method,
            request.url.path,
            response.status_code,
            latency_ms,
        )
        return response
