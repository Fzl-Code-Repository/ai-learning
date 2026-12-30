# 企业知识库 / 内部助手 Agent

面向企业内部场景的 AI Agent 项目：员工用自然语言查询制度文档、工单状态、假期余额，Agent 通过**权限感知 RAG 检索**与**内部工具调用**给出带引用来源的回答，并支持多轮对话。

> 当前阶段：工程骨架（mock LLM + 本地 mock 检索，无 API Key 即可跑通全链路）。真实 LLM、向量库与内部系统接入见路线图。

## 功能

已实现（骨架）：
- FastAPI 服务：`GET /health`、`POST /chat`（带引用来源）、`POST /chat/stream`（流式占位）
- LangGraph Agent 图：意图路由 → 工具调用 → 生成回复，条件边分发
- 内部工具：文档检索、工单查询（mock）、假期余额查询（mock）
- RAG 链路接口层：加载 / 切分 / 向量化 / 检索 / 重排各自独立接口，本地 mock 实现
- 权限感知检索：文档按 `allowed_roles` 过滤，普通员工查不到受限文档（有测试覆盖）
- 多轮记忆：按 `session_id` 保存会话历史
- 可观测性：请求日志 + 耗时统计中间件（`X-Request-Id` / `X-Latency-Ms` 响应头）
- 评测骨架：`eval/` 数据集格式示例 + 跑分脚本

规划中：真实 LLM 接入、真实 embedding 与向量库、rerank 模型、MCP 工具接入、评测集扩充、部署与监控。

## 架构

```mermaid
flowchart LR
    U[员工] --> API[FastAPI<br/>/chat /chat/stream]
    API --> G[LangGraph Agent]
    G --> R{意图路由}
    R -->|知识问题| T1[文档检索工具]
    R -->|工单| T2[工单查询工具]
    R -->|假期| T3[假期查询工具]
    R -->|闲聊| GEN[生成回复]
    T1 --> RAG[RAG 链路<br/>切分/向量化/检索/重排<br/>权限过滤]
    T1 --> GEN
    T2 --> GEN
    T3 --> GEN
    API <--> MEM[(会话记忆)]
    API --> OBS[日志与耗时统计]
```

## 技术选型理由

- **FastAPI**：异步性能好，Pydantic 校验与 OpenAPI 文档开箱即用，适合 Agent 服务的流式响应场景。
- **LangGraph**：用状态图显式编排 Agent 节点与条件边，比黑盒 AgentExecutor 更可控、可测试，便于加人工确认、重试与兜底分支。
- **RAG 接口分层**：加载、切分、embedding、向量检索、rerank 各自可替换，骨架期用本地 mock 验证链路与权限逻辑，之后逐个换真实实现，避免一次性耦合。
- **权限前置过滤**：在检索候选集阶段按角色过滤，而不是生成后再遮盖，从源头避免受限内容进入上下文。

## 本地运行

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --reload
```

另开终端试一下：

```bash
curl localhost:8000/health
curl -X POST localhost:8000/chat -H 'Content-Type: application/json' \
  -d '{"message":"报销要在多久内提交？","session_id":"demo","user_role":"employee"}'
curl -X POST localhost:8000/chat -H 'Content-Type: application/json' \
  -d '{"message":"帮我查工单 T1001","session_id":"demo"}'
```

运行测试与评测：

```bash
pytest
python eval/run_eval.py
```

Docker：

```bash
docker build -t enterprise-kb-agent .
docker run -p 8000:8000 enterprise-kb-agent
```

配置见 `.env.example`（复制为 `.env`，不要提交真实密钥）。

## 指标

待测：评测集扩充到 30–50 条并接入真实 LLM 后，记录回答准确率、引用正确率、平均时延与单次成本，只写真实测得的数据。

## 路线图

1. 接入真实 LLM（function calling 替代规则路由，流式逐 token 输出）
2. 真实 RAG：文档解析（PDF/Markdown）、embedding 模型、向量库（pgvector/Milvus）、rerank 模型
3. 内部工具 MCP 化，工单/假期接真实内部 API
4. 评测集扩充至 30–50 条，建立回归评测与失败案例分析
5. 可观测性：链路追踪（LangSmith/OpenTelemetry）、成本与时延看板
6. 部署：Docker Compose / K8s，CI 跑测试与评测
