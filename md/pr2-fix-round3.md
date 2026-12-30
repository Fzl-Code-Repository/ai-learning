# PR #2 Round 3 修复说明（恢复模式并发覆盖）

- 分支：`feat/learning-web`，基线远端 `8c3fadb`（Round 2 复审提交）
- 范围：仅修复复审唯一阻塞漏洞，不扩展功能，不合并 main、不部署

## 漏洞

恢复模式 `force` 写入绕过冲突检查：A、B 两恢复页，A 恢复并写新记录后，
B 的确认重置/导入旧备份仍覆盖 A（复审已浏览器实测复现）。

## 修复

- `web/src/App.tsx`：`force` 仅允许从恢复模式进入恢复导入/确认重置操作，
  不再绕过最新持久化快照校验；恢复导入与重置与普通写入一样走 `saveIfUnchanged`，
  比较本页载入的损坏原始文本与当前 `readRaw`。冲突时阻止写入、提示
  「其他标签已恢复/更新，当前恢复页面过期，请重新加载」，不解除恢复保护、不覆盖。
- 冲突横幅在恢复模式下也显示（含重新加载入口），此前恢复模式隐藏冲突提示。
- `web/src/store.ts`：`LoadResult` 新增 `rawKnown`。初始读取失败时 `rawKnown=false`、
  快照未知（`undefined`），`saveIfUnchanged` 以 `unknown-snapshot` 阻止写入，
  不把 null 当已知空存储覆盖；`readRaw` 读取失败抛错，与空数据 null 明确区分。
  重新加载刷新恢复状态、快照已知后才可操作。空存储 `rawKnown=true`，首次保存不受影响。

## 测试（实际运行，2026-12-30）

```bash
cd web
npm ci        # 成功，added 101 packages
npm test      # 2 files, 28 tests passed（原 25 + 新增 3）
npm run build # 成功，40 modules，JS 370.60 kB / gzip 120.71 kB
npm run preview -- --host 127.0.0.1 --port 4180  # 探活 HTTP 200
```

新增回归测试（`web/src/store.test.ts` Round3 组）：
- A 恢复+保存（u1 记录、150 分）后，B 旧恢复页确认重置与导入旧备份均被阻止
  （reason=changed），持久化数据与积分不变。
- 初始读取失败快照未知：写入被阻止（reason=unknown-snapshot），原数据不变；
  重新加载后快照已知、恢复状态刷新。
- 空存储与读取失败明确区分，首次保存正常。

## 待审项

- 未做浏览器内 A/B 双恢复页逐项点击实测（单测覆盖冲突逻辑），建议复审按原复现步骤回归。
- localStorage read→compare→write 为顺序冲突检测，非跨进程原子事务；
  严格同一瞬间竞争未验证，强并发需 Web Locks/IndexedDB（本轮未扩展架构）。
- Docker/真实服务器部署、真实手机录入与触屏拖拽仍待部署验收。
