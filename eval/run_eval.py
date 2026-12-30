"""评测脚本骨架：加载 JSONL 数据集，逐条调用 Agent，统计关键词命中与引用来源命中。

用法：python eval/run_eval.py [dataset.jsonl]
只输出真实跑出来的数字；数据集扩充到 30-50 条后再谈准确率。
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.agent.graph import run_agent  # noqa: E402


def main(path: str) -> None:
    rows = [json.loads(line) for line in Path(path).read_text(encoding="utf-8").splitlines() if line.strip()]
    keyword_hits = 0
    source_hits = 0
    source_total = 0
    for i, row in enumerate(rows):
        state = run_agent(
            message=row["question"],
            session_id=f"eval-{i}",
            user_id="demo-user",
            user_role=row.get("user_role", "employee"),
            history=[],
        )
        answer = state["answer"]
        keywords = row.get("expected_keywords", [])
        kw_ok = all(k in answer for k in keywords) if keywords else True
        keyword_hits += kw_ok
        expected_source = row.get("expected_source")
        if expected_source:
            source_total += 1
            sources = [c["source"] for c in state.get("citations", [])]
            source_hits += expected_source in sources
        print(f"[{i}] kw={'OK' if kw_ok else 'MISS'} q={row['question']}")
    print(f"\n共 {len(rows)} 条；关键词命中 {keyword_hits}/{len(rows)}；引用来源命中 {source_hits}/{source_total}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "eval/dataset.example.jsonl")
