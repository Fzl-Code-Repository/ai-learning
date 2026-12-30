# AI Agent 学习打卡网站（前端）

React + TypeScript + Vite + Tailwind CSS 的学习打卡网站，配合仓库根目录的企业知识库 Agent 项目使用。

## 功能

- 第一周 7 个学习单元：学习内容、动手任务、自测问题、Bilibili / YouTube 推荐链接
- 快速录入学习成果：日期、时长、完成情况、学习总结、卡点
- 积分系统：完成打卡 +100、写总结 +50、连续打卡 3/5/7 天奖励、同一单元不重复刷分、余额与流水
- 小商品兑换：清单可增删、兑换扣分并生成记录（预置为示例商品）
- 卡点定位：汇总各单元卡点与查漏项，支持搜索、按单元/状态筛选、标记已解决、跳回单元
- Merlin 总结：提交学习总结后解锁，含查漏补缺清单（可勾选）
- 可编辑思维导图（mind-elixir）：增删改节点、拖拽、折叠、自动保存、导出 PNG
- 进度总览：完成率、连续天数、总时长、积分与各单元时长图表
- 深色 / 浅色主题、响应式布局、打卡庆祝动效
- GitHub 项目地址与 Codex 协作说明设置区

数据保存在浏览器 `localStorage`；数据层在 `src/store.ts` 做了适配接口，之后接 FastAPI 后端时实现同一接口即可切换。

## 本地开发

```bash
cd web
npm install
npm run dev
```

## 构建与部署到服务器

一条命令用 Docker 部署（服务器需装 Docker）：

```bash
cd web
docker build -t ai-learning-web .
docker run -d --name ai-learning-web -p 8080:80 --restart unless-stopped ai-learning-web
```

然后访问 `http://服务器IP:8080`。有域名时在前置反向代理（Nginx/Caddy）里把域名转发到 8080 并配 HTTPS 即可。

不用 Docker 也可以：`npm run build` 后把 `dist/` 交给任意静态服务器（仓库内 `nginx.conf` 可直接参考，含 SPA 回退与静态资源缓存）。

## 目录

```
web/
  src/
    App.tsx            五个视图：总览 / 学习单元 / 卡点定位 / 积分兑换 / 项目设置
    data.ts            第一周 7 单元预置内容与已核实视频链接
    store.ts           数据层适配（localStorage，预留 FastAPI 接口）
    types.ts           类型定义
    components/
      MindMap.tsx      可编辑思维导图（mind-elixir）
  Dockerfile / nginx.conf
```
