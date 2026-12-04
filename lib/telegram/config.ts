export interface TelegramConfig {
  botToken: string;
  secret: string;
  groupId?: string;
  configured: boolean;
}

export function validateTelegramConfig(): TelegramConfig {
  const botToken = process.env.TELEGRAM_BOT_TOKEN || '';
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET || '';
  const groupId = process.env.TELEGRAM_GROUP_ID || process.env.TELEGRAM_ADMIN_CHAT_ID || undefined;
  return {
    botToken,
    secret,
    groupId,
    configured: Boolean(botToken && secret),
  };
}
