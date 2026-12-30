# PR #2 审查修复 Round 1（feat/learning-web）

- 审查基线：`c7f0c9f`（Request changes，暂不合并/部署）
- 本轮范围：P0/P1 全部 + P2 尽量做；同一分支提交，不 force push，提交前已同步远端
- 结论：请按审查「复验通过标准」复验；未经用户确认不合并、不部署

## 修复对照

### 1. 打卡数据校验 / 本地日期（P0）
- `today` 改为本地日历日期 `localDateStr()`，连续天数用纯日期算法（`addDays`），不再 ISO UTC 截取；北京时间 00:30 默认日期为当天。
- 保存层纯函数 `validateCheckin`：真实日历日期、不晚于今天、时长有限非负整数且 ≤1440；校验失败不写记录、不发积分，表单内显式报错。
- 新单元默认状态「进行中」、时长 0，避免误录。
- 连续里程碑按**所有完成日期的历史最长连续**计算，补签回填也触发；3/5/7 天分别 +60/+100/+140，每档只发一次，规则写在总览页与 README。

### 2. 保存失败不静默 / 数据损坏恢复（P0）
- 唯一写入口 `commit`：先落盘成功才更新界面；`localStorage` 写入抛错（配额等）显式 toast 报错，不显示成功庆祝、不假装已保存。
- 读取做 schema/版本校验（数据版本升至 v2，含 v1 自动迁移）；JSON 损坏时保留原始数据到 `ai-learning-web-corrupt-backup-<时间>` 备份 key，不覆盖原数据，页面顶部显式报错并给出恢复途径。
- 设置页新增导出/导入 JSON 备份（导入前二次确认、校验结构）；README 说明 localStorage 按设备/浏览器/源隔离、不跨设备同步。

### 3. 卡点与查漏同步（P1）
- 卡点一行一条、独立 ID；文本未变的保留 ID 与 resolved，新增/改写为新 ID 未解决，被删行移除——卡点 A 解决后改 B，B 仍未解决。
- 查漏清单单一状态源 `gapResolved`，单元视图 checkbox 与卡点定位视图双向一致；已解决项保留在列表中，可恢复未解决。
- 查漏项仅在单元提交总结解锁后生成；初始无学习记录时问题定位为 0 条，无未学习误报。

### 4. 快捷保存与商品编辑/兑换校验（P1）
- Ctrl/Cmd+S 快捷保存（preventDefault + 同一校验 + 成功/失败提示）。
- 商品可编辑名称/积分/备注；积分必须正整数；兑换在纯函数 `applyRedeem` 基于最新 state 原子校验，余额不足不扣分、不生成记录；连点有防重入守卫，不产生负余额；旧兑换历史保留。

### 5. 防误操作与内容标注（P1）
- 导图重置二次确认；PNG 导出失败显式提示；监听 `operation` 与 `expandNode` 事件，增删改、拖拽、折叠/展开变更都落盘，刷新恢复。
- 视频链接在 `data.ts` 注释、单元页脚注与 README 标明来源：Merlin 于 2026-12-30 提供并核实；Merlin 预置总结标注「学习参考」。

### P2
- 手机录入：选中单元后自动滚动定位到录入表单。
- GitHub URL 校验：仅 `https://github.com/owner/repo`。
- 主题 system/light/dark 三档，系统变化自动跟随；支持 `prefers-reduced-motion`（关动画与庆祝粒子）。
- `web/compose.yaml`：`docker compose up -d --build` 一条命令部署，`WEB_PORT` 可配置端口防冲突，带 /health 健康检查；nginx 增加 /health、HTML 不长期缓存。
- `App.tsx` 拆分：五视图移入 `src/views/`，纯函数业务层 `src/lib/logic.ts`，共享样式 `src/ui.ts`。
- 新增 Vitest 单测（日期/积分/卡点/兑换/备份/迁移），见下。

## 测试结果（实际运行）

```bash
cd web
npm ci            # 成功
npm test          # vitest run：2 files, 20 tests passed
npm run build     # tsc -b && vite build 成功，40 modules，JS 362.18 kB (gzip 118.25 kB)
npm run preview -- --host 127.0.0.1 --port 4180   # HTTP 200，标题正确
```

单测覆盖：本地日期跨午夜、非法日期/未来日期/负时长/超 1440/非整数拒绝且不写不发分、完成+100/总结+50/重复不涨分、里程碑补签触发且每档一次、同日多单元算一天、初始查漏 0 条、卡点 A→B 不继承 resolved、一行一条、查漏仅解锁生成且 toggle 双向一致可恢复、兑换余额不足/连点不负余额/正整数校验、GitHub URL 校验、数据损坏识别、v1 迁移、备份导出导入往返。

## 未验证 / 待审项

- Docker 构建未实测（本机无 Docker CLI），compose.yaml 与 nginx.conf 为静态配置，请在服务器或有 Docker 环境复验 `docker compose up -d --build` 与 /health。
- 导图拖拽/折叠刷新恢复：已监听 expandNode + operation 落盘，未做浏览器内逐项点击实测，请复验。
- 未加 Playwright E2E（本轮以 Vitest 单测 + build + preview 探活为准），可下一轮补。
- 未保存切换单元提示（P2 可选项）未做；数据仍仅 localStorage，未接 FastAPI 同步（接口预留，备份导入导出先行）。
- 旧版 `gapResolved` 中 `blocker:<unitId>` 的已解决标记在迁移时不映射到新卡点条目（旧结构无法对应到具体卡点文本），升级后卡点默认为未解决，可重新标记。
