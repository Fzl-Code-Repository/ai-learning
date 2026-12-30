from app.tools.internal import search_documents


def test_employee_cannot_see_salary_doc():
    hits = search_documents("薪酬结构与职级带宽", user_role="employee")
    assert all(h["doc_id"] != "doc-salary" for h in hits)


def test_hr_can_see_salary_doc():
    hits = search_documents("薪酬结构与职级带宽", user_role="hr")
    assert any(h["doc_id"] == "doc-salary" for h in hits)


def test_employee_can_see_expense_doc():
    hits = search_documents("报销审批", user_role="employee")
    assert any(h["doc_id"] == "doc-expense" for h in hits)
