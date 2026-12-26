import type { Locale } from './types';

export interface BilingualCopy {
  zh: string;
  en: string;
}

export interface RoundtableStarterTopic {
  id: string;
  category: BilingualCopy;
  title: BilingualCopy;
  prompt: BilingualCopy;
  tags: string[];
  suggestedTwinIds: string[];
}

export const ROUNDTABLE_STARTER_TOPICS: RoundtableStarterTopic[] = [
  {
    id: 'topic_product_focus',
    category: { zh: '产品取舍', en: 'Product Strategy' },
    title: {
      zh: '砍掉 80% 需求，还是做全功能平台？',
      en: 'Cut 80% of Features or Build an All-in-One Platform?',
    },
    prompt: {
      zh: '我们的 AI 工具同时收到大客户“我要全套工作流与权限后台”和小团队“我只想要一个 10 秒能上手的单点神器”两类需求。如果未来 90 天只能押注一条主线，怎么取舍？各自最容易忽略的致命假设是什么？',
      en: 'Our AI tool is pulled between enterprise buyers asking for full workflows/RBAC and small teams wanting a 10-second sharp utility. If the next 90 days can only bet on one spine, what should we cut—and what fatal assumption is each side blind to?',
    },
    tags: ['focus', 'product', 'trade-offs'],
    suggestedTwinIds: [
      'sample_craft_product',
      'sample_first_principles_eng',
      'sample_leverage_thinker',
    ],
  },
  {
    id: 'topic_ai_security',
    category: { zh: 'AI 工程与安全', en: 'AI Engineering' },
    title: {
      zh: '多租户 AI / RAG 上线前的安全红线与架构取舍',
      en: 'Multi-Tenant AI / RAG Trust Boundaries Before Launch',
    },
    prompt: {
      zh: '一套多租户 RAG 应用即将上线：向量检索依赖模型生成的过滤参数、解析插件挂载了宿主机容器套接字、OCR 文本直接拼进系统提示词、500 报错日志会记录完整请求头。如何在不拖垮迭代速度的前提下，先做最关键的架构减法与边界加固？',
      en: 'A multi-tenant RAG app is about to launch with LLM-supplied tenant filters, host docker socket mounts inside parser containers, raw OCR text concatenated into system prompts, and auth headers logged on HTTP 500s. Which boundaries must be hardened first—and which complexity can be deleted outright?',
    },
    tags: ['rag', 'security', 'architecture'],
    suggestedTwinIds: [
      'sample_first_principles_eng',
      'sample_inversion_sage',
      'sample_curious_physicist',
    ],
  },
  {
    id: 'topic_global_gtm',
    category: { zh: '出海与杠杆', en: 'GTM & Leverage' },
    title: {
      zh: '开源工具 90 天全球化冷启动与 PLG 定价破局',
      en: '90-Day Open-Core Global Launch & PLG Pricing',
    },
    prompt: {
      zh: '一个面向全球开发者的开源 CLI 工具准备做商业化，当前规划是：本地运行前强制预约销售演示、85% 的启动预算砸泛曝光广告、定价直接从免费跳到 $2000/月起的企业版。请从专长杠杆、用户体验和逆向排雷角度重新设计这 90 天。',
      en: 'An open-core developer CLI plans to force a sales-demo wall before first run, spend 85% of a tiny launch budget on display ads, and jump straight from Free to a $2,000/mo 20-seat Enterprise plan. Rethink these 90 days through product craft, leverage, and inversion.',
    },
    tags: ['open-core', 'plg', 'pricing'],
    suggestedTwinIds: [
      'sample_leverage_thinker',
      'sample_craft_product',
      'sample_inversion_sage',
    ],
  },
  {
    id: 'topic_hardtech_inversion',
    category: { zh: '逆向决策', en: 'Inversion & DD' },
    title: {
      zh: '高增长故事背后的反共识排雷与护城河真伪',
      en: 'Separating Real Moats from Narrative in High-Growth Tech',
    },
    prompt: {
      zh: '某高增长硬科技供应商季度末出货暴增 60%（集中在两家新设关联分销商），应收账款周转天数从 45 天飙升至 168 天，且常规维护研发费用被资本化以抬高利润率，92% 封装产能依赖单一节点。请从逆向思维和第一性原理拆穿伪护城河，并给出最简单的验证问题。',
      en: 'A hyped hard-tech supplier posted +60% quarter-end shipments to two newly formed related-party distributors, DSO jumped from 45 to 168 days, routine maintenance R&D was capitalized, and 92% of packaging relies on one constrained node. Strip away the narrative and expose the real falsification tests.',
    },
    tags: ['inversion', 'moat', 'research'],
    suggestedTwinIds: [
      'sample_inversion_sage',
      'sample_curious_physicist',
      'sample_first_principles_eng',
    ],
  },
  {
    id: 'topic_saas_contract',
    category: { zh: '商业与风险', en: 'Contracts & Risk' },
    title: {
      zh: '跨境企业级合作条款中的不对等风险博弈',
      en: 'Asymmetric Risk & Trust in Cross-Border Enterprise Deals',
    },
    prompt: {
      zh: '一份跨境企业级 SaaS 协议约定：供应商赔偿上限为 12 个月费用，但客户因 API 误用需承担无限间接损失；合同默认 2 年自动续约且允许单方涨价 35%；跨境子处理商无 SCC 与 72 小时漏洞通知义务。如果你坐在谈判桌旁，哪些原则绝对不能退让，哪些是正常商业惯例？',
      en: 'A cross-border enterprise SaaS deal caps vendor liability at 12 months while exposing the customer to unlimited consequential damages for API misuse, auto-renews for 2 years with unilateral +35% hikes, and allows undisclosed cross-border sub-processors without SCCs or 72-hour breach notice. Where do you draw hard lines versus normal commercial trust?',
    },
    tags: ['contracts', 'risk', 'incentives'],
    suggestedTwinIds: [
      'sample_inversion_sage',
      'sample_leverage_thinker',
      'sample_craft_product',
    ],
  },
];

export function listRoundtableTopics(): RoundtableStarterTopic[] {
  return ROUNDTABLE_STARTER_TOPICS.map((t) => ({
    ...t,
    tags: [...t.tags],
    suggestedTwinIds: [...t.suggestedTwinIds],
  }));
}

export function getRoundtableTopic(topicId: string): RoundtableStarterTopic | null {
  const id = topicId.trim();
  const found = ROUNDTABLE_STARTER_TOPICS.find((t) => t.id === id);
  return found
    ? {
        ...found,
        tags: [...found.tags],
        suggestedTwinIds: [...found.suggestedTwinIds],
      }
    : null;
}

export function getTopicPrompt(topic: RoundtableStarterTopic, locale: Locale): string {
  return topic.prompt[locale];
}
