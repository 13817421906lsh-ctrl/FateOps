import { getAgentTwin } from './agent-twins';
import { appendGatewayAuditEntry, GATEWAY_AUDIT_FILE_PATH } from './gateway-audit';
import { executeTwinViaCoreOrUpstream, type TwinExecutorFn } from './marketplace-router';
import type { AgentTwinProfile, Locale, TwinAgeStage } from './types';

export interface RoundtableTurn {
  twinId: string;
  twinName: string;
  tagline: string;
  capabilityLevel: AgentTwinProfile['capabilityLevel'];
  currentMbti?: string;
  age?: number;
  ageStage?: TwinAgeStage;
  content: string;
  adapterKind: string;
  leakBlocked: boolean;
  durationMs?: number;
}

export interface RoundtableRoundRequest {
  topic: string;
  twinIds: string[];
  followUpPrompt?: string;
  priorTurns?: Array<{
    twinId: string;
    twinName: string;
    content: string;
  }>;
  round?: number;
  locale?: Locale;
}

export interface RoundtableRoundResult {
  round: number;
  topic: string;
  followUpPrompt?: string;
  turns: RoundtableTurn[];
}

function buildRoundPrompt(params: {
  topic: string;
  currentTwin: AgentTwinProfile;
  peerCount: number;
  priorTurns?: Array<{ twinId: string; twinName: string; content: string }>;
  followUpPrompt?: string;
  locale: Locale;
}): string {
  const { topic, currentTwin, peerCount, priorTurns, followUpPrompt, locale } = params;
  const hasPrior = Array.isArray(priorTurns) && priorTurns.length > 0;

  if (!hasPrior) {
    if (locale === 'en') {
      return [
        `You are participating in a judge-free Roundtable collision with ${peerCount} distinct thinkers. There is NO AI referee—the human reader wants sharp, contrasting perspective grounded in your own mental models.`,
        '',
        `Topic: ${topic}`,
        '',
        'Respond directly and concisely with: (1) your core stance, (2) the key assumption others are likely missing, and (3) one sharp question or concrete next experiment.',
      ].join('\n');
    }
    return [
      `你正在参加一场无裁判圆桌碰撞（共 ${peerCount} 位不同思维模型的嘉宾）。这里没有 AI 裁判打分，提问者只想听见立足你自身认知框架、锋利而真诚的真实视角。`,
      '',
      `议题：${topic}`,
      '',
      '请直接给出：(1) 你的核心判断；(2) 其他人最容易忽略的关键盲区；(3) 一个值得立刻验证的问题或最小实验。',
    ].join('\n');
  }

  const peerSummary = priorTurns
    .map((turn) => {
      const label = turn.twinId === currentTwin.id ? `${turn.twinName} (你上一轮 / Your prior view)` : turn.twinName;
      const snippet = turn.content.trim().slice(0, 1200);
      return `### ${label}\n${snippet}`;
    })
    .join('\n\n');

  const followUp = followUpPrompt?.trim();
  if (locale === 'en') {
    return [
      `Roundtable Follow-Up Round — Original Topic: ${topic}`,
      '',
      'Previous round views from the table:',
      peerSummary,
      '',
      followUp
        ? `Human prompt / challenge for this round: ${followUp}`
        : 'Challenge the other participants directly: expose the riskiest blind spot in their reasoning, acknowledge where they changed your mind (if at all), and sharpen your own stance.',
    ].join('\n');
  }

  return [
    `圆桌交锋下一轮 —— 原始议题：${topic}`,
    '',
    '上一轮各位嘉宾的观点如下：',
    peerSummary,
    '',
    followUp
      ? `本轮追问 / 交锋指令：${followUp}`
      : '请直接回应甚至反驳其他嘉宾：指出对方假设里最危险的盲区，同时诚实说明有没有哪一点值得吸收，再给出你更锋利的修正结论。',
  ].join('\n');
}

export async function runRoundtableRound(
  req: RoundtableRoundRequest,
  options: {
    twinsRootDir?: string;
    communityTwinsDir?: string;
    auditFilePath?: string | false;
    executor?: TwinExecutorFn;
  } = {}
): Promise<RoundtableRoundResult> {
  const topic = String(req.topic ?? '').trim();
  const followUpPrompt = req.followUpPrompt?.trim() || undefined;
  if (!topic && !followUpPrompt) {
    throw new Error('请先输入圆桌讨论议题或追问内容。');
  }

  const uniqueIds = Array.from(
    new Set((Array.isArray(req.twinIds) ? req.twinIds : []).map((id) => String(id).trim()).filter(Boolean))
  );
  if (uniqueIds.length < 2 || uniqueIds.length > 4) {
    throw new Error('圆桌碰撞需要选择 2–4 位分身嘉宾。');
  }

  const twins: AgentTwinProfile[] = [];
  for (const id of uniqueIds) {
    const twin = getAgentTwin(id, {
      twinsRootDir: options.twinsRootDir,
      communityTwinsDir: options.communityTwinsDir,
      sanitizePublic: false,
    });
    if (!twin) {
      throw new Error(`未找到分身：${id}`);
    }
    twins.push(twin);
  }

  const locale: Locale = req.locale === 'en' ? 'en' : 'zh';
  const resolvedRound =
    typeof req.round === 'number' && Number.isFinite(req.round) && req.round >= 1
      ? Math.floor(req.round)
      : Array.isArray(req.priorTurns) && req.priorTurns.length > 0
        ? 2
        : 1;

  const auditPath =
    options.auditFilePath === false
      ? null
      : typeof options.auditFilePath === 'string'
        ? options.auditFilePath
        : options.twinsRootDir
          ? null
          : GATEWAY_AUDIT_FILE_PATH;

  const turns = await Promise.all(
    twins.map(async (twin): Promise<RoundtableTurn> => {
      const prompt = buildRoundPrompt({
        topic: topic || followUpPrompt || '',
        currentTwin: twin,
        peerCount: twins.length,
        priorTurns: req.priorTurns,
        followUpPrompt,
        locale,
      });

      const startedAt = Date.now();
      const outcome = await executeTwinViaCoreOrUpstream(twin, prompt, locale, {
        executor: options.executor,
      });

      if (auditPath) {
        await appendGatewayAuditEntry(
          {
            twinId: twin.id,
            channel: 'web_hire',
            adapterKind: outcome.adapterKind,
            status: 200,
            durationMs: outcome.durationMs ?? Date.now() - startedAt,
            promptTokensEst: Math.max(1, Math.ceil(prompt.length / 4)),
            completionTokensEst: Math.max(1, Math.ceil(outcome.content.length / 4)),
            leakBlocked: outcome.leakBlocked,
          },
          { auditFilePath: auditPath }
        ).catch(() => undefined);
      }

      return {
        twinId: twin.id,
        twinName: twin.name,
        tagline: twin.tagline,
        capabilityLevel: twin.capabilityLevel,
        currentMbti: twin.currentMbti,
        age: twin.age,
        ageStage: twin.ageStage,
        content: outcome.content,
        adapterKind: outcome.adapterKind,
        leakBlocked: outcome.leakBlocked,
        durationMs: outcome.durationMs ?? Date.now() - startedAt,
      };
    })
  );

  return {
    round: resolvedRound,
    topic: topic || followUpPrompt || '',
    followUpPrompt,
    turns,
  };
}
