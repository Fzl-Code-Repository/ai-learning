# PR #2 Round 2 修复说明（数据安全三项）

基线：`feat/learning-web` @ `b8a0858`（Round 1 复审提交）。小范围修复，未重写前端、未加无关功能。

## P1-1 深层 schema 校验（`web/src/store.ts`）

- v2 严格校验：`version===2`、完整必要字段（checkins/blockers/points/rewards/redemptions/gapResolved/mindmaps/githubUrl/codexNotes/theme）、`revision` 若存在须为非负整数。
- 逐项校验：checkins（unitId 与 key 一致、真实日期、时长整数 0–1440、status 枚举、文本字段）、points（非零整数金额、真实日期、唯一 ID）、rewards/redemptions（正整数积分、唯一 ID）、blockers（resolved 布尔、唯一 ID）、gapResolved 值必须布尔、mindmaps 递归校验 mind-elixir 树（topic 文本、expanded 布尔、children 数组、深度上限）。
- 导入严格识别：包装格式要求 `app==='ai-learning-web'`；非法结构抛错且不覆盖现有数据。无版本旧 v1 仅按明确旧 schema（核心字段齐全）识别兼容，`{}` 等任意对象拒绝。
- 设置页导入：先校验 → 确认 → 自动下载当前数据备份 → 才覆盖。
- 新增 `revision` 字段（每次成功写入递增；旧 v2 数据缺失按 0 兼容）。

## P1-2 多标签覆盖（`web/src/store.ts` + `web/src/App.tsx`）

- 写入前比较持久化快照与本标签上次已知快照（`saveIfUnchanged`），不一致即阻止写入并明确提示，不静默覆盖；表单输入保留在本页。
- 监听 `storage` 事件，其他标签更新后本页出现冲突横幅（可重新加载，提示先复制重要输入）。
- 打卡/兑换均走同一 commit 入口，冲突时不发分、不扣分、不生成记录。

## P1-3 损坏数据可信恢复（`web/src/store.ts` + `web/src/App.tsx`）

- 只有备份 key 实际写入成功才展示备份位置；备份失败明确说明原文仍在原位置。
- 损坏/读取失败进入恢复模式：普通写入全部阻止（含主题切换禁用），原 key 不覆盖。
- 恢复面板提供：导出原始内容、导入有效备份恢复、明确确认重置；成功后解除恢复模式与错误提示（不再残留到刷新）。

## 非阻塞顺手

- 学习单元页顶部加「⚡ 快速打卡」定位按钮，首次进入也可一键滚到录入表单。

## 测试（实际运行，2026-12-30）

```bash
cd web
npm ci        # 成功
npm test      # 2 files, 25 tests passed（原 20 + 新增 5）
npm run build # 成功，40 modules，JS 370.14 kB / gzip 120.58 kB
npm run preview -- --host 127.0.0.1 --port 4180  # HTTP 200，标题「AI Agent 学习打卡」
```

新增测试覆盖：`{}`、`{"version":2,"checkins":{"u1":null}}`、points=[null]、负/字符串金额、重复 ID、非法导图、gapResolved 非布尔、缺字段、app 标识不匹配均拒绝导入；合法 v2 导出与真实 v1 fixture 可恢复；A/B 两标签旧快照写入被阻止且 A 记录保留、B 重载后合并两条都在；损坏+备份写入失败时 backupKey 为 null、原 key 保持、进入恢复模式；备份成功才报告位置、导入有效备份后退出恢复。

## 待审/未解决

- 未做浏览器内多标签/恢复模式逐项点击实测（以单测模拟冲突与恢复逻辑）；建议复审时在 Chromium 双标签复现原场景。
- 未加 Playwright E2E（路线图）。
- Docker/compose 仍未实测（本机无 Docker CLI），部署前需在服务器验证。
- 数据仍为 localStorage，未接 FastAPI 同步；冲突策略为「阻止+提示重载」，非自动合并。
- 未经用户确认不合并 main、不部署。
