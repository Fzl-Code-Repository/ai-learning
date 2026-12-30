# AI Agent 学习打卡网站（前端）

React + TypeScript + Vite + Tailwind CSS 的学习打卡网站，配合仓库根目录的企业知识库 Agent 项目使用。

## 功能

- 第一周 7 个学习单元：学习内容、动手任务、自测问题、Bilibili / YouTube 推荐链接
  - 视频链接来源：由 Merlin 于 2026-12-30 提供并核实，原样使用。
  - Merlin 预置总结在界面标注「学习参考」，待结合用户实际总结动态生成。
- 快速录入学习成果：日期（本地日历日期，不晚于今天）、时长（0–1440 整数分钟）、完成情况（默认进行中）、学习总结、卡点（一行一条）；支持 Ctrl/Cmd+S 保存
- 积分系统：完成打卡 +100、写总结 +50（同单元各只发一次）；连续打卡里程碑 3 天 +60 / 5 天 +100 / 7 天 +140，按历史最长连续计算、每档只发一次，补签回填也算；余额、累计与流水可见
- 小商品兑换：清单可增删改（名称/积分/备注，积分正整数），兑换原子校验，余额不足不扣分不生成记录（预置为示例商品）
- 卡点定位：汇总各单元卡点（独立 ID）与已解锁单元的查漏项，支持搜索、按单元/状态筛选、标记已解决/恢复、跳回单元；查漏状态与单元视图单一数据源、双向一致
- Merlin 总结：提交学习总结后解锁，含查漏补缺清单（可勾选）
- 可编辑思维导图（mind-elixir）：增删改节点、拖拽、折叠（状态落盘）、自动保存、导出 PNG、重置二次确认
- 进度总览：完成率、连续天数、总时长、积分与各单元时长图表、积分规则说明
- 主题跟随系统 / 浅色 / 深色三档，支持 prefers-reduced-motion；响应式布局、打卡庆祝动效
- GitHub 项目地址（校验 https://github.com/owner/repo）与 Codex 协作说明设置区

## 数据与备份（重要）

数据保存在浏览器 `localStorage`，按**设备、浏览器、站点源隔离，不跨手机/电脑同步**，清理缓存也可能丢失。

- 保存失败（存储配额等）会显式报错，不会假装保存成功；数据损坏时保留原始备份并在页面顶部提示恢复途径，不静默覆盖。
- 设置页可**导出/导入 JSON 备份**，换设备时导出后在新设备导入即可恢复。建议定期备份。
- 数据层在 `src/store.ts` 做了适配接口，之后接 FastAPI 后端（登录与同步）时实现同一接口即可切换。

## 本地开发与测试

```bash
cd web
npm ci
npm run dev
npm test        # Vitest 单测：日期/积分/卡点/兑换/备份校验
npm run build   # tsc + vite build
```

## 部署到服务器（一条命令）

服务器装好 Docker 后：

```bash
cd web
docker compose up -d --build
```

默认访问 `http://服务器IP:8080`。端口冲突时可配置：`WEB_PORT=18080 docker compose up -d --build`（避免与后端容器同端口）。容器带 `/health` 健康检查。

有域名时，在前置反向代理（Nginx/Caddy）把域名转发到该端口并配 HTTPS 即可；注意 localStorage 按站点源隔离，换域名/协议后数据不自动迁移，用导出/导入备份搬家。

不用 Docker 也可以：`npm run build` 后把 `dist/` 交给任意静态服务器（仓库内 `nginx.conf` 可直接参考，含 SPA 回退、HTML 不长期缓存、静态资源长缓存与 /health）。

## 目录

```
web/
  src/
    App.tsx            外壳：导航、主题、唯一写入口（先落盘后更新，失败显式报错）
    views/             五个视图：Overview / Units / Gaps / Rewards / Settings
    lib/logic.ts       纯函数业务层：本地日期、校验、积分、卡点、兑换（有单测）
    data.ts            第一周 7 单元预置内容与 Merlin 核实视频链接
    store.ts           数据层适配（localStorage，schema 校验/迁移/备份，预留 FastAPI 接口）
    types.ts           类型定义
    components/
      MindMap.tsx      可编辑思维导图（mind-elixir）
  compose.yaml / Dockerfile / nginx.conf
```
