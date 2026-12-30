"""RAG 本地 mock 实现：字符二元组哈希向量 + 余弦相似度 + 关键词重排。

不依赖任何模型下载，行为确定，适合骨架与测试。真实接入时替换
Embedder / VectorStore / Reranker 三个类即可，Pipeline 接口不变。
"""

from __future__ import annotations

import hashlib
import math
import re

from app.rag.documents import SAMPLE_DOCUMENTS
from app.rag.interfaces import Chunk, Document, SearchHit

_DIM = 256


def _tokens(text: str) -> list[str]:
    """中文按字符二元组、英文按单词切分，粗糙但够 mock 检索用。"""
    text = text.lower()
    words = re.findall(r"[a-z0-9]+", text)
    han = re.findall(r"[\u4e00-\u9fff]", text)
    bigrams = ["".join(han[i : i + 2]) for i in range(len(han) - 1)]
    return words + han + bigrams


class SampleLoader:
    def load(self) -> list[Document]:
        return list(SAMPLE_DOCUMENTS)


class SimpleSplitter:
    """按句号/长度粗切分；真实项目换递归切分 + overlap。"""

    def __init__(self, max_chars: int = 200) -> None:
        self.max_chars = max_chars

    def split(self, doc: Document) -> list[Chunk]:
        pieces = [doc.content[i : i + self.max_chars] for i in range(0, len(doc.content), self.max_chars)]
        return [
            Chunk(
                doc_id=doc.doc_id,
                title=doc.title,
                source=doc.source,
                text=piece,
                allowed_roles=list(doc.allowed_roles),
            )
            for piece in pieces
            if piece.strip()
        ]


class HashEmbedder:
    """哈希词袋向量：同词映射同维度，余弦相似度近似关键词匹配。"""

    def embed(self, text: str) -> list[float]:
        vec = [0.0] * _DIM
        for tok in _tokens(text):
            idx = int(hashlib.md5(tok.encode()).hexdigest(), 16) % _DIM
            vec[idx] += 1.0
        norm = math.sqrt(sum(v * v for v in vec)) or 1.0
        return [v / norm for v in vec]


class InMemoryVectorStore:
    """内存向量库。search 时先按 user_role 做权限过滤，再算相似度。"""

    def __init__(self) -> None:
        self._chunks: list[Chunk] = []
        self._vectors: list[list[float]] = []

    def add(self, chunks: list[Chunk], vectors: list[list[float]]) -> None:
        self._chunks.extend(chunks)
        self._vectors.extend(vectors)

    def search(self, query_vector: list[float], top_k: int, user_role: str) -> list[SearchHit]:
        hits: list[SearchHit] = []
        for chunk, vec in zip(self._chunks, self._vectors):
            if user_role not in chunk.allowed_roles:
                continue  # 权限感知：无权限文档不进入候选集
            score = sum(a * b for a, b in zip(query_vector, vec))
            if score > 0:
                hits.append(SearchHit(chunk=chunk, score=score))
        hits.sort(key=lambda h: h.score, reverse=True)
        return hits[:top_k]


class KeywordReranker:
    """按查询词在文本中的命中数重排；真实项目换 cross-encoder rerank。"""

    def rerank(self, query: str, hits: list[SearchHit]) -> list[SearchHit]:
        q_tokens = set(_tokens(query))

        def boost(hit: SearchHit) -> float:
            overlap = len(q_tokens & set(_tokens(hit.chunk.text)))
            return hit.score + 0.05 * overlap

        return sorted(hits, key=boost, reverse=True)


class RagPipeline:
    """组装加载/切分/向量化/检索/重排，对外只暴露 search。"""

    def __init__(self) -> None:
        self.embedder = HashEmbedder()
        self.store = InMemoryVectorStore()
        self.reranker = KeywordReranker()
        splitter = SimpleSplitter()
        for doc in SampleLoader().load():
            chunks = splitter.split(doc)
            self.store.add(chunks, [self.embedder.embed(c.text) for c in chunks])

    def search(self, query: str, user_role: str = "employee", top_k: int = 3) -> list[SearchHit]:
        candidates = self.store.search(self.embedder.embed(query), top_k=top_k * 3, user_role=user_role)
        return self.reranker.rerank(query, candidates)[:top_k]


_pipeline: RagPipeline | None = None


def get_pipeline() -> RagPipeline:
    global _pipeline
    if _pipeline is None:
        _pipeline = RagPipeline()
    return _pipeline
