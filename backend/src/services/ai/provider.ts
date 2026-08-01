/**
 * The ONLY place an HTTP call to an LLM happens.
 *
 * Provider-agnostic: OpenRouter, OpenAI, Ollama, or any OpenAI-compatible
 * endpoint. Swapping providers is an env change, not a refactor.
 *
 * See AI_INTEGRATION_PLAN.md §6.3 and DECISIONS.md D-007.
 */
import dotenv from 'dotenv';
import { z, ZodType } from 'zod';

dotenv.config();

// ── Config ──────────────────────────────────────────────────────────────

export const aiConfig = {
  baseUrl: process.env.AI_BASE_URL ?? 'https://openrouter.ai/api/v1',
  apiKey: process.env.AI_API_KEY ?? '',
  model: process.env.AI_MODEL ?? 'deepseek/deepseek-v4-flash',
  reasoningModel: process.env.AI_MODEL_REASONING ?? 'deepseek/deepseek-v4-pro',
  appName: process.env.AI_APP_NAME ?? 'smart-time-table',
  timeoutMs: Number(process.env.AI_TIMEOUT_MS ?? 90_000),
};

export function assertAiConfigured(): void {
  if (!aiConfig.apiKey) {
    throw new AiError(
      'AI_API_KEY is not set in backend/.env. The AI endpoints cannot run without it.',
      'NOT_CONFIGURED',
    );
  }
}

/** USD per token. Extend as models are added; unknown models report zero cost. */
const PRICING: Record<string, { in: number; out: number }> = {
  'deepseek/deepseek-v4-flash': { in: 0.00000014, out: 0.00000028 },
  'deepseek/deepseek-v4-pro': { in: 0.000000435, out: 0.00000087 },
  'deepseek/deepseek-v3.2': { in: 0.000000269, out: 0.0000004 },
  'deepseek/deepseek-chat': { in: 0.0000002574, out: 0.0000010287 },
};

// ── Types ───────────────────────────────────────────────────────────────

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_call_id?: string;
}

export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface RawToolCall {
  id: string;
  name: string;
  /** Raw JSON string. Always parse — never string-match. */
  arguments: string;
}

export interface Usage {
  promptTokens: number;
  completionTokens: number;
  /** Reasoning tokens billed as completion. Reasoning models spend these
   *  before emitting any content — the main cause of silent truncation. */
  reasoningTokens: number;
  /** Provider-reported cost when available, else derived from PRICING. */
  costUsd: number;
  costIsExact: boolean;
}

export interface CompletionResult {
  text: string;
  toolCalls: RawToolCall[];
  usage: Usage;
  model: string;
  finishReason: string;
  /** Reasoning trace, when the model exposes one. Debugging aid — never
   *  shown to end users and never parsed as output. */
  reasoning?: string;
}

export type AiErrorCode =
  | 'NOT_CONFIGURED'
  | 'AUTH'
  | 'NO_CREDITS'
  | 'RATE_LIMIT'
  | 'TIMEOUT'
  | 'NETWORK'
  | 'UPSTREAM'
  | 'TRUNCATED'
  | 'REFUSED'
  | 'VALIDATION';

export class AiError extends Error {
  constructor(
    message: string,
    public readonly code: AiErrorCode,
    public readonly detail?: unknown,
  ) {
    super(message);
    this.name = 'AiError';
  }
}

// ── Core call ───────────────────────────────────────────────────────────

interface CompleteOptions {
  system?: string;
  messages: ChatMessage[];
  tools?: ToolDefinition[];
  /**
   * 'required' forces at least one tool call — use it when structured output
   * is the point. Without it, models frequently answer in prose and emit no
   * tool calls at all, which reads as "no proposals" downstream.
   */
  toolChoice?:
    | { type: 'function'; function: { name: string } }
    | 'auto'
    | 'none'
    | 'required';
  model?: string;
  maxTokens?: number;
  /** Ask for a JSON object back. Not all models honour this — always validate. */
  jsonMode?: boolean;
}

export async function complete(opts: CompleteOptions): Promise<CompletionResult> {
  assertAiConfigured();

  const model = opts.model ?? aiConfig.model;
  const messages: ChatMessage[] = opts.system
    ? [{ role: 'system', content: opts.system }, ...opts.messages]
    : opts.messages;

  // Reasoning models spend completion tokens on reasoning before emitting any
  // content or tool calls. A budget that looks generous for the visible answer
  // can still truncate mid-reasoning, so the floor here is deliberately high.
  const body: Record<string, unknown> = {
    model,
    messages,
    max_tokens: opts.maxTokens ?? 6000,
  };
  if (opts.tools?.length) body.tools = opts.tools;
  if (opts.toolChoice) body.tool_choice = opts.toolChoice;
  if (opts.jsonMode) body.response_format = { type: 'json_object' };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), aiConfig.timeoutMs);

  let res: Response;
  try {
    res = await fetch(`${aiConfig.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${aiConfig.apiKey}`,
        'Content-Type': 'application/json',
        'X-Title': aiConfig.appName,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new AiError(`LLM request timed out after ${aiConfig.timeoutMs}ms.`, 'TIMEOUT');
    }
    throw new AiError(`Network error reaching ${aiConfig.baseUrl}.`, 'NETWORK', err);
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    switch (res.status) {
      case 401:
        throw new AiError('AI_API_KEY was rejected (invalid or revoked).', 'AUTH', detail);
      case 402:
        throw new AiError(
          'OpenRouter account has no credits. There is no free DeepSeek tier — ' +
            'add credit at openrouter.ai/credits.',
          'NO_CREDITS',
          detail,
        );
      case 429:
        throw new AiError('Rate limited by the AI provider.', 'RATE_LIMIT', detail);
      default:
        throw new AiError(`AI provider returned ${res.status}.`, 'UPSTREAM', detail);
    }
  }

  const data: any = await res.json();
  const choice = data?.choices?.[0] ?? {};
  const message = choice.message ?? {};
  const finishReason: string = choice.finish_reason ?? 'unknown';

  const promptTokens = data?.usage?.prompt_tokens ?? 0;
  const completionTokens = data?.usage?.completion_tokens ?? 0;
  const reasoningTokens =
    data?.usage?.completion_tokens_details?.reasoning_tokens ?? 0;
  const price = PRICING[model];
  const providerCost = data?.usage?.cost;

  const usage: Usage = {
    promptTokens,
    completionTokens,
    reasoningTokens,
    costUsd:
      typeof providerCost === 'number'
        ? providerCost
        : price
          ? promptTokens * price.in + completionTokens * price.out
          : 0,
    costIsExact: typeof providerCost === 'number',
  };

  // A refusal is a content outcome, not an HTTP error — check it explicitly.
  if (message.refusal) {
    throw new AiError(`Model refused the request: ${message.refusal}`, 'REFUSED', {
      usage,
    });
  }

  const toolCalls: RawToolCall[] = (message.tool_calls ?? []).map((c: any) => ({
    id: c.id,
    name: c.function?.name,
    arguments: c.function?.arguments ?? '{}',
  }));

  // Truncation must be loud. Silently returning an empty result here was a
  // real bug: the model burned its whole budget on reasoning and the caller
  // saw "no proposals" rather than "ran out of tokens".
  if (finishReason === 'length' && !toolCalls.length && !message.content) {
    throw new AiError(
      `Model hit the ${body.max_tokens}-token limit before producing output ` +
        `(${reasoningTokens} tokens went to reasoning). Raise maxTokens.`,
      'TRUNCATED',
      { usage },
    );
  }

  return {
    text: message.content ?? '',
    toolCalls,
    usage,
    model: data?.model ?? model,
    finishReason,
    reasoning: message.reasoning ?? undefined,
  };
}

// ── Validated helpers ───────────────────────────────────────────────────

/**
 * Call the model and validate its JSON output against a Zod schema.
 * On validation failure, one repair round-trip with the error, then throw.
 *
 * Invariant: unvalidated model output is never returned to a caller.
 */
export async function completeJson<T>(
  schema: ZodType<T>,
  opts: CompleteOptions,
): Promise<{ data: T; usage: Usage; repaired: boolean }> {
  const first = await complete({ ...opts, jsonMode: true });
  const attempt = tryParse(schema, first.text);
  if (attempt.ok) {
    return { data: attempt.value, usage: first.usage, repaired: false };
  }

  // One repair round-trip: hand the model its own output plus the error.
  const repair = await complete({
    ...opts,
    jsonMode: true,
    messages: [
      ...opts.messages,
      { role: 'assistant', content: first.text },
      {
        role: 'user',
        content:
          `That response failed schema validation:\n${attempt.error}\n\n` +
          `Return corrected JSON only. No prose, no markdown fences.`,
      },
    ],
  });

  const second = tryParse(schema, repair.text);
  if (!second.ok) {
    throw new AiError(
      `Model output failed schema validation twice. Last error: ${second.error}`,
      'VALIDATION',
      { first: first.text, second: repair.text },
    );
  }

  return {
    data: second.value,
    usage: mergeUsage(first.usage, repair.usage),
    repaired: true,
  };
}

/**
 * Call the model with tools and validate each tool call's arguments against
 * the matching Zod schema. Calls to unknown tools, or with arguments that
 * fail validation, are dropped and reported — never passed through.
 */
export async function completeWithTools<TName extends string>(
  toolSchemas: Record<TName, ZodType<any>>,
  opts: CompleteOptions,
): Promise<{
  text: string;
  calls: { name: TName; args: any }[];
  rejected: { name: string; reason: string }[];
  usage: Usage;
}> {
  // Guard: without a tools array the model can only answer in prose, and the
  // caller silently receives zero calls. That looked exactly like "the model
  // declined to propose anything" and was genuinely hard to spot — fail loudly.
  if (!opts.tools?.length) {
    throw new AiError(
      'completeWithTools was called without opts.tools. Pass the tool ' +
        'definitions, not just the validation schemas.',
      'VALIDATION',
    );
  }

  const result = await complete(opts);
  const calls: { name: TName; args: any }[] = [];
  const rejected: { name: string; reason: string }[] = [];

  for (const call of result.toolCalls) {
    const schema = (toolSchemas as Record<string, ZodType<any>>)[call.name];
    if (!schema) {
      rejected.push({ name: call.name, reason: 'Unknown tool (not in whitelist)' });
      continue;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(call.arguments);
    } catch {
      rejected.push({ name: call.name, reason: 'Arguments were not valid JSON' });
      continue;
    }
    const check = schema.safeParse(parsed);
    if (!check.success) {
      rejected.push({ name: call.name, reason: issuesToString(check.error) });
      continue;
    }
    calls.push({ name: call.name as TName, args: check.data });
  }

  return { text: result.text, calls, rejected, usage: result.usage };
}

// ── Internals ───────────────────────────────────────────────────────────

function tryParse<T>(
  schema: ZodType<T>,
  raw: string,
): { ok: true; value: T } | { ok: false; error: string } {
  // Models sometimes wrap JSON in markdown fences despite json_object mode.
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (e) {
    return { ok: false, error: `Not valid JSON: ${(e as Error).message}` };
  }
  const check = schema.safeParse(parsed);
  return check.success
    ? { ok: true, value: check.data }
    : { ok: false, error: issuesToString(check.error) };
}

function issuesToString(err: z.ZodError): string {
  return err.issues
    .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
    .join('; ');
}

export function mergeUsage(a: Usage, b: Usage): Usage {
  return {
    promptTokens: a.promptTokens + b.promptTokens,
    completionTokens: a.completionTokens + b.completionTokens,
    reasoningTokens: a.reasoningTokens + b.reasoningTokens,
    costUsd: a.costUsd + b.costUsd,
    costIsExact: a.costIsExact && b.costIsExact,
  };
}

/** Convert a Zod schema to a JSON-Schema tool parameter block. */
export function toToolDefinition(
  name: string,
  description: string,
  schema: ZodType<any>,
): ToolDefinition {
  const json = z.toJSONSchema(schema) as Record<string, unknown>;
  delete json.$schema;
  return { type: 'function', function: { name, description, parameters: json } };
}
