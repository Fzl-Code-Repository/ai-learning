"""RAG 链路接口层：加载 → 切分 → 向量化 → 检索 → 重排。

每一步都是独立 Protocol，骨架阶段用本地 mock 实现（mock_impl.py），
后续可逐个替换为真实实现（PDF/Confluence 加载、bge embedding、
Milvus/pgvector 向量库、bge-reranker），上层调用不变。
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Protocol


@dataclass
class Document:
    """一篇企业文档。allowed_roles 是权限感知检索的过滤依据。"""

    doc_id: str
    title: str
    content: str
    source: str
    allowed_roles: list[str] = field(default_factory=lambda: ["employee"])


@dataclass
class Chunk:
    """切分后的文本块，保留所属文档与权限信息。"""

    doc_id: str
    title: str
    source: str
    text: str
    allowed_roles: list[str]


@dataclass
class SearchHit:
    chunk: Chunk
    score: float


class DocumentLoader(Protocol):
    def load(self) -> list[Document]: ...


class TextSplitter(Protocol):
    def split(self, doc: Document) -> list[Chunk]: ...


class Embedder(Protocol):
    def embed(self, text: str) -> list[float]: ...


class VectorStore(Protocol):
    def add(self, chunks: list[Chunk], vectors: list[list[float]]) -> None: ...

    def search(
        self, query_vector: list[float], top_k: int, user_role: str
    ) -> list[SearchHit]: ...


class Reranker(Protocol):
    def rerank(self, query: str, hits: list[SearchHit]) -> list[SearchHit]: ...
