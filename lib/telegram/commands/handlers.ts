import { COMMAND_HANDLERS } from './registry';

export function registerAllHandlers(): void {
  COMMAND_HANDLERS['/start'] = async ({ client, chatId }) => {
    await client.sendMessage(
      chatId,
      'Welcome to VizTR Spatial Studio. Use /help to view available commands.',
      { parse_mode: 'HTML' }
    );
  };

  COMMAND_HANDLERS['/help'] = async ({ client, chatId }) => {
    await client.sendMessage(
      chatId,
      'Available commands:\n/start - Start session\n/help - Show help',
      { parse_mode: 'HTML' }
    );
  };
}

registerAllHandlers();
