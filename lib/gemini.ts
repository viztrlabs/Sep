import { GoogleGenAI, type GenerateContentResponse } from '@google/genai';

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

const ALLOWED_TEXT_MODELS = new Set<string>([
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
]);

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiServiceError(
      'Gemini API key is not configured on the server. Please check Settings > Secrets.',
      503
    );
  }

  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedKey = apiKey;
  }

  return cachedClient;
}

export function resolveSafeGeminiModel(requested?: string): string {
  if (requested && ALLOWED_TEXT_MODELS.has(requested)) {
    return requested;
  }
  return DEFAULT_GEMINI_MODEL;
}

export class GeminiServiceError extends Error {
  status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = 'GeminiServiceError';
    this.status = status;
  }
}

export function normalizeGeminiError(error: unknown): GeminiServiceError {
  if (error instanceof GeminiServiceError) {
    return error;
  }
  const errObj = error as { status?: number; code?: number; message?: string } | null;
  const rawStatus = Number(errObj?.status ?? errObj?.code ?? 0);
  const rawMessage = typeof errObj?.message === 'string' ? errObj.message : 'Gemini request failed';

  if (rawStatus === 400 && /API_KEY_INVALID|API key not valid/i.test(rawMessage)) {
    return new GeminiServiceError(
      'Invalid Gemini API key. Please check your key in Settings > Secrets.',
      400
    );
  }
  if (rawStatus === 403 || /PERMISSION_DENIED/i.test(rawMessage)) {
    return new GeminiServiceError(
      'Gemini API access denied. Please verify your API key in Settings > Secrets.',
      403
    );
  }
  if (rawStatus === 429 || /RESOURCE_EXHAUSTED/i.test(rawMessage)) {
    return new GeminiServiceError(
      'Gemini API quota exceeded. Please try again shortly or check your billing tier in Settings > Secrets.',
      429
    );
  }
  if (rawStatus === 404 || /NOT_FOUND/i.test(rawMessage)) {
    return new GeminiServiceError(
      'The requested Gemini model was not found.',
      404
    );
  }

  const status = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 502;
  return new GeminiServiceError(rawMessage, status);
}

function isRetryableError(error: unknown): boolean {
  const errObj = error as { status?: number; code?: number; message?: string } | null;
  const status = Number(errObj?.status ?? errObj?.code ?? 0);
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

export async function generateGeminiContent(params: {
  prompt: string;
  systemInstruction?: string;
  model?: string;
  maxRetries?: number;
}): Promise<{ text: string; model: string }> {
  const ai = getGeminiClient();
  const model = resolveSafeGeminiModel(params.model);
  const maxRetries = params.maxRetries ?? 2;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response: GenerateContentResponse = await ai.models.generateContent({
        model,
        contents: params.prompt,
        config: params.systemInstruction
          ? { systemInstruction: params.systemInstruction }
          : undefined,
      });

      const text = (response.text ?? '').trim();
      if (!text) {
        throw new GeminiServiceError('Gemini returned an empty response.', 502);
      }
      return { text, model };
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries && isRetryableError(err)) {
        const delayMs = 400 * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw normalizeGeminiError(err);
    }
  }

  throw normalizeGeminiError(lastError);
}

export async function generateGeminiContentStream(params: {
  prompt: string;
  systemInstruction?: string;
  model?: string;
}): Promise<{
  stream: AsyncGenerator<GenerateContentResponse>;
  model: string;
}> {
  const ai = getGeminiClient();
  const model = resolveSafeGeminiModel(params.model);

  try {
    const stream = await ai.models.generateContentStream({
      model,
      contents: params.prompt,
      config: params.systemInstruction
        ? { systemInstruction: params.systemInstruction }
        : undefined,
    });
    return { stream, model };
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}
