import { GoogleGenAI } from '@google/genai';
import { stripMarkdownCodeFences, TEACHER_SYSTEM_INSTRUCTION } from './src/utils/explanation.ts';

export type InteractionInput =
  | string
  | Array<
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'text'; text: string }
    >;

export function createGeminiClient(timeoutMs = 25000): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Please add it in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
      timeout: timeoutMs,
    },
  });
}

export function formatErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message || err.name;
  if (typeof err === 'string') return err;
  return 'Unknown Gemini API error';
}

export function isRateLimitError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as Record<string, unknown>;
  if (record.status === 429 || record.statusCode === 429) return true;
  const msg = formatErrorMessage(err);
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('Rate limit exceeded') ||
    msg.includes('too_many_requests')
  );
}

export function isTransientBusyError(err: unknown): boolean {
  const msg = formatErrorMessage(err).toLowerCase();
  if (err && typeof err === 'object') {
    const status = (err as Record<string, unknown>).status;
    if (status === 503 || status === 502 || status === 504) return true;
  }
  return (
    msg.includes('503') ||
    msg.includes('high demand') ||
    msg.includes('unavailable') ||
    msg.includes('timed out') ||
    msg.includes('timeout')
  );
}

export function isAuthOrConfigError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as Record<string, unknown>;
  if (record.status === 401 || record.status === 403 || record.status === 400) return true;
  const msg = formatErrorMessage(err);
  return (
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('API_KEY_INVALID') ||
    msg.includes('GEMINI_API_KEY is not configured') ||
    msg.includes('INVALID_ARGUMENT') ||
    msg.includes('403')
  );
}

export function isFallbackEligibleError(err: unknown): boolean {
  if (isAuthOrConfigError(err)) return false;
  if (isRateLimitError(err) || isTransientBusyError(err)) return true;

  if (err && typeof err === 'object') {
    const record = err as Record<string, unknown>;
    const status = typeof record.status === 'number' ? record.status : undefined;
    if (status && status >= 500) return true;
    const name = typeof record.name === 'string' ? record.name : '';
    if (
      name.includes('Timeout') ||
      name.includes('Connection') ||
      name.includes('InternalServer') ||
      name.includes('ServiceUnavailable')
    ) {
      return true;
    }
  }

  const msg = formatErrorMessage(err).toLowerCase();
  return (
    msg.includes('aborted') ||
    msg.includes('econnreset') ||
    msg.includes('fetch failed') ||
    msg.includes('500')
  );
}

async function callFlashLite(params: {
  input: InteractionInput;
  schema: Record<string, unknown>;
  systemInstruction: string;
  timeoutMs: number;
}): Promise<string> {
  const ai = createGeminiClient(params.timeoutMs);
  const interaction = await ai.interactions.create(
    {
      model: 'gemini-3.5-flash-lite',
      input: params.input,
      system_instruction: params.systemInstruction,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: params.schema,
      },
      store: false,
    },
    { retries: { strategy: 'none' } } as Record<string, unknown>
  );
  return interaction.output_text ?? '';
}

async function callHydrogen(params: {
  input: InteractionInput;
  schema: Record<string, unknown>;
  systemInstruction: string;
  timeoutMs: number;
}): Promise<string> {
  const ai = createGeminiClient(params.timeoutMs);
  const interaction = await ai.interactions.create(
    {
      model: 'gemini-4-hydrogen',
      input: params.input,
      system_instruction: params.systemInstruction,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: params.schema,
      },
      store: false,
    },
    { retries: { strategy: 'none' } } as Record<string, unknown>
  );
  return interaction.output_text ?? '';
}

export async function runInteractionWithFallback(params: {
  input: InteractionInput;
  schema: Record<string, unknown>;
  systemInstruction?: string;
}): Promise<{ outputText: string; modelUsed: string }> {
  const sys = params.systemInstruction ?? TEACHER_SYSTEM_INSTRUCTION;

  try {
    const outputText = await callFlashLite({
      input: params.input,
      schema: params.schema,
      systemInstruction: sys,
      timeoutMs: 45000,
    });
    return { outputText, modelUsed: 'gemini-3.5-flash-lite' };
  } catch (primaryErr) {
    if (!isFallbackEligibleError(primaryErr)) {
      throw primaryErr;
    }
  }

  // Backup attempt via gemini-4-hydrogen, then one quick retry on flash-lite
  try {
    const outputText = await callHydrogen({
      input: params.input,
      schema: params.schema,
      systemInstruction: sys,
      timeoutMs: 18000,
    });
    return { outputText, modelUsed: 'gemini-4-hydrogen' };
  } catch (secondaryErr) {
    if (!isFallbackEligibleError(secondaryErr)) {
      throw secondaryErr;
    }
  }

  await new Promise((resolve) => setTimeout(resolve, 900));
  const retryText = await callFlashLite({
    input: params.input,
    schema: params.schema,
    systemInstruction: sys,
    timeoutMs: 45000,
  });
  return { outputText: retryText, modelUsed: 'gemini-3.5-flash-lite' };
}

export async function runStructuredJson<T>(params: {
  input: InteractionInput;
  schema: Record<string, unknown>;
  systemInstruction?: string;
}): Promise<T> {
  const { outputText } = await runInteractionWithFallback(params);
  const cleaned = stripMarkdownCodeFences(outputText);
  if (!cleaned) {
    throw new Error('Empty response from Gemini.');
  }
  return JSON.parse(cleaned) as T;
}
