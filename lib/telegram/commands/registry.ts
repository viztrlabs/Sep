import type { TelegramClient } from '../client';

export interface TelegramCommandContext {
  client: TelegramClient;
  chatId: number;
  from: {
    id: number;
    first_name?: string;
    username?: string;
  };
  messageId: number;
}

export type TelegramCommandHandler = (ctx: TelegramCommandContext) => Promise<void>;

export const COMMAND_HANDLERS: Record<string, TelegramCommandHandler> = {};

export function isKnownCommand(command: string): boolean {
  return Object.prototype.hasOwnProperty.call(COMMAND_HANDLERS, command);
}

export function getCommandHandler(command: string): TelegramCommandHandler | undefined {
  return COMMAND_HANDLERS[command];
}
