"""示例企业文档（均为虚构示例数据，仅用于骨架演示与测试）。

注意「薪酬保密制度」的 allowed_roles 不含 employee，
用于验证权限感知检索：普通员工查不到受限文档。
"""

from __future__ import annotations

from app.rag.interfaces import Document

SAMPLE_DOCUMENTS: list[Document] = [
    Document(
        doc_id="doc-expense",
        title="费用报销制度（示例）",
        content="员工报销需在费用发生后 30 天内提交，单笔超过 1000 元需部门负责人审批。"
        "差旅住宿标准为一线城市每晚不超过 600 元，交通优先选择高铁二等座。",
        source="wiki/expense-policy",
        allowed_roles=["employee", "manager", "hr"],
    ),
    Document(
        doc_id="doc-leave",
        title="年假政策（示例）",
        content="入职满 1 年享有 5 天年假，满 5 年享有 10 天年假，满 10 年享有 15 天年假。"
        "年假需提前 3 个工作日在系统提交申请，经直属主管审批后生效。",
        source="wiki/leave-policy",
        allowed_roles=["employee", "manager", "hr"],
    ),
    Document(
        doc_id="doc-it",
        title="IT 设备申领流程（示例）",
        content="新员工入职默认配发笔记本电脑一台。设备故障可在内部工单系统提交维修申请，"
        "IT 部门承诺 2 个工作日内响应。外设申领需主管审批。",
        source="wiki/it-equipment",
        allowed_roles=["employee", "manager", "hr"],
    ),
    Document(
        doc_id="doc-salary",
        title="薪酬保密制度（示例，受限）",
        content="薪酬结构与职级带宽属于公司机密，仅 HR 与管理层可查阅。"
        "员工之间不得打听、传播他人薪酬信息。",
        source="wiki/salary-confidential",
        allowed_roles=["manager", "hr"],
    ),
]
