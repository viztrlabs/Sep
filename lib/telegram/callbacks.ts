import type { TelegramClient } from './client';

export async function handleCallbackQuery(
  client: TelegramClient,
  callbackQuery: {
    id: string;
    from: { id: number; first_name?: string; username?: string };
    message?: { chat?: { id: number } };
    data?: string;
  }
): Promise<void> {
  await client.answerCallbackQuery(callbackQuery.id, { text: 'Received' });
}
