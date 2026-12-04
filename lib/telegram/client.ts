export class TelegramApiError extends Error {
  public readonly errorCode: number;
  public readonly description: string;

  constructor(errorCode: number, description: string) {
    super(`Telegram API Error (${errorCode}): ${description}`);
    this.name = 'TelegramApiError';
    this.errorCode = errorCode;
    this.description = description;
  }
}

export interface TelegramClient {
  sendMessage: (
    chatId: number | string,
    text: string,
    options?: Record<string, unknown>
  ) => Promise<any>;
  answerCallbackQuery: (
    callbackQueryId: string,
    options?: Record<string, unknown>
  ) => Promise<any>;
}

export function createTelegramClient(tokenOverride?: string): TelegramClient {
  const token = tokenOverride || process.env.TELEGRAM_BOT_TOKEN || '';

  async function call(method: string, payload: Record<string, unknown>) {
    if (!token) {
      return { ok: false, description: 'TELEGRAM_BOT_TOKEN not configured' };
    }
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error_code?: number;
      description?: string;
      result?: unknown;
    };
    if (!res.ok || json.ok === false) {
      throw new TelegramApiError(
        json.error_code ?? res.status,
        json.description ?? 'Telegram request failed'
      );
    }
    return json.result;
  }

  return {
    sendMessage: (chatId, text, options = {}) =>
      call('sendMessage', { chat_id: chatId, text, ...options }),
    answerCallbackQuery: (callbackQueryId, options = {}) =>
      call('answerCallbackQuery', { callback_query_id: callbackQueryId, ...options }),
  };
}
