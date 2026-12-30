import type { Unit } from './types'

// 第一周预置学习单元。
// 视频链接来源：由 Merlin 于 2026-12-30 提供并核实，原样使用（非用户占位、非候选链接）。
// merlinSummary 为 Merlin 预置总结，界面标注「学习参考」，待结合用户实际总结动态生成。
export const UNITS: Unit[] = [
  {
    id: 'u1',
    day: '周一',
    title: 'LLM API 工程化',
    goal: '把大模型 API 当成一个不稳定的外部服务来工程化接入。',
    content: ['流式输出（SSE）与增量渲染', '结构化输出与 JSON 模式校验', 'Function Calling 的调用闭环', '超时、重试、限流与降级兜底'],
    tasks: ['用 FastAPI 写一个流式 /chat 接口', '给一次工具调用加上参数校验和失败兜底'],
    questions: ['流式输出中断时前端怎么处理？', '结构化输出校验失败的重试策略是什么？'],
    videos: [
      { label: 'Bilibili：Function Calling 与 MCP', url: 'https://www.bilibili.com/opus/1283906045668753431' },
      { label: 'YouTube：LangGraph 工具调用教程', url: 'https://www.youtube.com/watch?v=io9oIBbmfIE' },
    ],
    merlinSummary: ['LLM API 的本质是不稳定外部依赖：超时、限流、格式漂移都要预设兜底。', '流式输出解决的是感知延迟，结构化输出解决的是可编程性，两者是工程化的地基。'],
    gapChecklist: ['能说清 SSE 与 WebSocket 在流式场景的取舍', '能写出工具调用失败时的重试与降级逻辑'],
    mindSeed: [
      { topic: '流式输出', children: ['SSE 增量渲染', '中断与续传'] },
      { topic: '结构化输出', children: ['JSON 校验', '失败重试'] },
      { topic: '稳定性', children: ['超时/限流', '降级兜底'] },
    ],
  },
  {
    id: 'u2',
    day: '周二',
    title: 'Prompt 与上下文工程',
    goal: '从写提示词升级到管理上下文窗口的工程。',
    content: ['System / User / Tool 消息分工', '上下文预算与裁剪策略', 'Few-shot 与示例选择', 'Prompt 注入的防护思路'],
    tasks: ['给知识库助手写一版带引用要求的 System Prompt', '设计一套超长上下文的裁剪规则'],
    questions: ['上下文里放什么、不放什么，依据是什么？', '如何防用户用输入覆盖系统指令？'],
    videos: [
      { label: 'Bilibili：Agent 智能体开发全流程', url: 'https://www.bilibili.com/zh-Hans/video/BV1zKNQ6ZEqv' },
      { label: 'YouTube：Agent Patterns', url: 'https://www.youtube.com/watch?v=hoP6N2QWuq4' },
    ],
    merlinSummary: ['上下文工程的核心是预算分配：指令、检索结果、历史、工具结果在窗口里竞争位置。', '注入防护靠分层：系统指令隔离、工具结果当数据不当指令、输出侧校验。'],
    gapChecklist: ['能解释上下文裁剪的优先级顺序', '能举例说明一类 Prompt 注入及防护'],
    mindSeed: [
      { topic: '消息分工', children: ['System 指令', 'Tool 结果隔离'] },
      { topic: '上下文预算', children: ['裁剪策略', '历史压缩'] },
      { topic: '安全', children: ['注入防护', '输出校验'] },
    ],
  },
  {
    id: 'u3',
    day: '周三',
    title: 'Agent 范式',
    goal: '分清 ReAct、Plan-and-Execute、Workflow 各自的适用边界。',
    content: ['ReAct：推理与行动交替', 'Plan-and-Execute：先规划后执行', 'Workflow：确定性编排', '范式选型与成本/可控性权衡'],
    tasks: ['用三种范式各画一遍知识库问答的流程', '写下选型理由，能在面试里讲 2 分钟'],
    questions: ['什么场景不该用 Agent，用 Workflow 更好？', 'ReAct 循环失控怎么兜底？'],
    videos: [
      { label: 'YouTube：Agent Patterns', url: 'https://www.youtube.com/watch?v=hoP6N2QWuq4' },
      { label: 'Bilibili：Agent 智能体开发全流程', url: 'https://www.bilibili.com/zh-Hans/video/BV1zKNQ6ZEqv' },
    ],
    merlinSummary: ['范式没有高下，只有可控性与灵活性的交换：越确定性的业务越该用 Workflow。', '生产级 Agent 的关键是步数上限、超时和人工兜底，而不是更聪明的规划。'],
    gapChecklist: ['能对比三种范式的成本与可控性', '能说清 Agent 循环的终止与兜底设计'],
    mindSeed: [
      { topic: 'ReAct', children: ['推理-行动循环', '步数上限'] },
      { topic: 'Plan-and-Execute', children: ['规划器', '执行器'] },
      { topic: 'Workflow', children: ['确定性编排', '人工节点'] },
    ],
  },
  {
    id: 'u4',
    day: '周四',
    title: 'LangGraph 核心',
    goal: '掌握状态图编排：节点、边、状态与持久化。',
    content: ['State 定义与 reducer', '节点与条件边', 'Checkpoint 与会话恢复', 'Human-in-the-loop 中断'],
    tasks: ['把项目骨架的 Agent 图跑通并画出来', '给图加一个条件分支并写测试'],
    questions: ['State 里什么该放、什么不该放？', 'Checkpoint 解决的是什么问题？'],
    videos: [
      { label: 'YouTube：LangGraph 工具调用教程', url: 'https://www.youtube.com/watch?v=io9oIBbmfIE' },
      { label: 'YouTube：LangChain 全栈课程', url: 'https://www.youtube.com/watch?v=DiS8egZehwc' },
    ],
    merlinSummary: ['LangGraph 的价值是把 Agent 循环显式成图：状态可查、分支可控、过程可恢复。', '面试讲 LangGraph 要落到状态设计和兜底分支，而不是 API 罗列。'],
    gapChecklist: ['能独立画出带条件边的状态图', '能解释 Checkpoint 与多轮记忆的关系'],
    mindSeed: [
      { topic: '状态', children: ['State 定义', 'Reducer'] },
      { topic: '编排', children: ['节点', '条件边'] },
      { topic: '持久化', children: ['Checkpoint', '人工中断'] },
    ],
  },
  {
    id: 'u5',
    day: '周五',
    title: 'RAG 链路',
    goal: '打通文档到答案的完整检索增强链路。',
    content: ['文档加载与切分策略', 'Embedding 与向量检索', 'Rerank 与混合检索', '引用溯源与幻觉控制'],
    tasks: ['给示例文档跑通切分到检索的全链路', '对比加 Rerank 前后的首位命中'],
    questions: ['切分粒度怎么定，依据是什么？', '检索不到时怎么回答才不幻觉？'],
    videos: [
      { label: 'Bilibili：RAG 方案讲解', url: 'https://www.bilibili.com/opus/1194341967364882439' },
      { label: 'YouTube：Complete RAG Course', url: 'https://www.youtube.com/watch?v=drtfB8Gxu3o' },
    ],
    merlinSummary: ['RAG 质量的大头在切分和召回，生成只是最后一公里。', '引用溯源既是产品功能，也是幻觉治理手段：没引用就降级回答。'],
    gapChecklist: ['能说清切分、召回、重排各自的影响', '能设计无答案时的兜底话术与策略'],
    mindSeed: [
      { topic: '入库', children: ['加载', '切分', '向量化'] },
      { topic: '检索', children: ['向量召回', 'Rerank'] },
      { topic: '生成', children: ['引用溯源', '幻觉控制'] },
    ],
  },
  {
    id: 'u6',
    day: '周六',
    title: '项目骨架',
    goal: '把企业知识库 Agent 的骨架跑通并讲清架构。',
    content: ['FastAPI 服务与模块划分', '权限感知检索设计', '评测集与跑分脚本', 'Docker 部署与 README'],
    tasks: ['本地启动服务并探活 /health', '对着架构图讲一遍 3 分钟项目介绍'],
    questions: ['权限过滤为什么要在候选集阶段做？', '评测集怎么建才不自欺欺人？'],
    videos: [
      { label: 'YouTube：LangChain 全栈课程', url: 'https://www.youtube.com/watch?v=DiS8egZehwc' },
      { label: 'Bilibili：Function Calling 与 MCP', url: 'https://www.bilibili.com/opus/1283906045668753431' },
    ],
    merlinSummary: ['骨架的意义是让每个面试问题都有代码落点：权限、评测、可观测性都先占位。', '指标只写实测的，待测就标注待测，这是可信度的一部分。'],
    gapChecklist: ['能讲清每个模块的职责与选型理由', '能现场演示问答带引用的完整链路'],
    mindSeed: [
      { topic: '服务层', children: ['FastAPI', '流式接口'] },
      { topic: 'Agent 层', children: ['LangGraph 图', '工具调用'] },
      { topic: '质量', children: ['评测集', '可观测性'] },
    ],
  },
  {
    id: 'u7',
    day: '周日',
    title: '周日复盘',
    goal: '把一周学习沉淀成能讲、能查、能补的资产。',
    content: ['回顾打卡与卡点清单', '自测问题逐个过关', '更新思维导图与总结', '定下周目标与优先级'],
    tasks: ['把未解决卡点排优先级', '写一段本周复盘并打卡'],
    questions: ['本周哪个概念还讲不清楚？', '下周只做三件事，是哪三件？'],
    videos: [
      { label: 'Bilibili：Agent 智能体开发全流程', url: 'https://www.bilibili.com/zh-Hans/video/BV1zKNQ6ZEqv' },
    ],
    merlinSummary: ['复盘的产出不是感想，是卡点清单和下周的取舍。', '能讲清楚才算学会：自测问题过不了关的，就是下周的重点。'],
    gapChecklist: ['卡点清单已排优先级', '下周三件事已明确'],
    mindSeed: [
      { topic: '回顾', children: ['打卡记录', '卡点清单'] },
      { topic: '自测', children: ['逐题过关', '标记盲区'] },
      { topic: '下周', children: ['三件事', '优先级'] },
    ],
  },
]

export const EXAMPLE_REWARDS = [
  { id: 'r1', name: '奶茶一杯（示例）', cost: 300, note: '示例商品，可改' },
  { id: 'r2', name: '技术书一本（示例）', cost: 800, note: '示例商品，可改' },
  { id: 'r3', name: '键帽一套（示例）', cost: 1200, note: '示例商品，可改' },
]
