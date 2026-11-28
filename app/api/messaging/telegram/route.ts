export const dynamic = 'force-dynamic'
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { validateTelegramConfig } from '@/lib/telegram/config';
import { createTelegramClient } from '@/lib/telegram/client';
import { UpdateSchema, extractCommand, isCommand, validateUpdate } from '@/lib/telegram/validation';
import { checkAndMarkProcessed } from '@/lib/telegram/deduplication';
import { COMMAND_HANDLERS, isKnownCommand, getCommandHandler } from '@/lib/telegram/commands/registry';
import { registerAllHandlers } from '@/lib/telegram/commands/handlers';
import { handleCallbackQuery } from '@/lib/telegram/callbacks';
import { getViztrAgentReply } from '@/lib/messaging/viztr-agent';
import { getConversationByThreadId, insertMessage } from '@/lib/chat/session';
import { publishChatMessage } from '@/lib/chat/realtime';
import { getChatConfig, parseSupportGroupId } from '@/lib/chat/config';
import { timingSafeEqualString } from '@/lib/security/crypto';

// Register all command handlers on module load
registerAllHandlers();

async function isDuplicateUpdate(supabaseAdmin: any, updateId: number): Promise<boolean> {
  const { data } = await supabaseAdmin
    .from('processed_updates')
    .select('update_id')
    .eq('update_id', updateId)
    .maybeSingle();
  return !!data;
}

async function markUpdateProcessed(supabaseAdmin: any, updateId: number): Promise<void> {
  await supabaseAdmin
    .from('processed_updates')
    .insert({ update_id: updateId, processed_at: new Date().toISOString() });
}

export async function POST(req: NextRequest) {
  // Admin-configured values first (Supabase settings), env vars as fallback.
  const chatConfig = await getChatConfig();
  if (!chatConfig.botToken) {
    return NextResponse.json({ ok: false, error: 'Telegram bot not configured' }, { status: 503 });
  }

  // Validate secret token via header (never in query params; fail closed if unconfigured)
  const expectedSecret = chatConfig.webhookSecret || (() => {
    try { return validateTelegramConfig().secret; } catch { return ''; }
  })();
  if (!expectedSecret) {
    return NextResponse.json(
      { ok: false, error: 'Telegram webhook secret not configured' },
      { status: 503 }
    );
  }
  const provided = req.headers.get('x-telegram-bot-api-secret-token') || '';
  if (!provided || !timingSafeEqualString(provided, expectedSecret)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized webhook' }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
  }

  // Validate update structure
  const validation = validateUpdate(payload);
  if (!validation.success) {
    return NextResponse.json({ ok: true }); // Ack invalid updates to prevent Telegram retries
  }

  const update = validation.data;
  const { update_id, message, callback_query } = update;

  // Deduplication using Supabase (falls back to in-memory if unavailable)
  const supabaseAdmin = getSupabaseAdmin();
  let isDuplicate = false;
  if (supabaseAdmin) {
    isDuplicate = await isDuplicateUpdate(supabaseAdmin, update_id);
    if (!isDuplicate) {
      await markUpdateProcessed(supabaseAdmin, update_id);
    }
  } else {
    // Fallback to in-memory dedup (local dev only)
    isDuplicate = !checkAndMarkProcessed(update_id);
  }

  if (isDuplicate) {
    return NextResponse.json({ ok: true, duplicate: true });
  }

  const client = createTelegramClient(chatConfig.botToken);

  // -----------------------------------------------------------------------
  // Website-visitor human handoff bridge.
  // Replies inside a bound Forum Topic are delivered to the browser widget
  // via Supabase Realtime on `messages`; the AI is never invoked here.
  // -----------------------------------------------------------------------
  const supportGroupId = parseSupportGroupId(chatConfig.supportGroupId);
  const chatId = message?.chat?.id;
  const senderChatId = message?.sender_chat?.id;
  const inSupportGroup =
    supportGroupId !== null &&
    (chatId === supportGroupId || senderChatId === supportGroupId);
  if (
    inSupportGroup &&
    message &&
    !(message.from?.is_bot || (message.sender_chat as any)?.is_bot)
  ) {
    const threadId = message.message_thread_id;
    const text = (message.text || '').trim();

    if (threadId && /^\/done(?:@\w+)?(?:\s|$)/i.test(text)) {
      if (!supabaseAdmin) {
        return NextResponse.json({ ok: false, error: 'Database not configured' }, { status: 503 });
      }
      const conv = await getConversationByThreadId(supabaseAdmin, threadId);
      if (conv) {
        await supabaseAdmin
          .from('conversations')
          .update({ mode: 'ai', closed_at: new Date().toISOString(), status: 'open' })
          .eq('id', conv.id);
        const notice = await insertMessage(supabaseAdmin, conv.id, {
          sender: 'system',
          text: 'The specialist closed this conversation. Our AI assistant is helping you again.',
        });
        if (notice) {
          await publishChatMessage({
            id: notice.id,
            conversationId: conv.id,
            sender: notice.sender,
            text: notice.text,
            status: notice.status,
            createdAt: notice.created_at,
            metadata: notice.metadata,
          });
        }
        await client.sendMessage(supportGroupId!, 'Done — this visitor is back with the AI assistant.', {
          message_thread_id: threadId,
          parse_mode: 'HTML',
        });
        return NextResponse.json({ ok: true, type: 'handoff_done', conversationId: conv.id });
      }
    }

    if (threadId && text) {
      const conv = await getConversationByThreadId(supabaseAdmin, threadId);
      if (conv) {
        const fromUser = message.from || message.sender_chat;
        const saved = await insertMessage(supabaseAdmin, conv.id, {
          sender: 'agent',
          text,
          metadata: {
            telegramMessageId: message.message_id,
            telegramFrom: (fromUser as any)?.username || (fromUser as any)?.first_name || (fromUser as any)?.title,
          },
        });
        if (saved) {
          await publishChatMessage({
            id: saved.id,
            conversationId: conv.id,
            sender: saved.sender,
            text: saved.text,
            status: saved.status,
            createdAt: saved.created_at,
            metadata: saved.metadata,
          });
        }
        return NextResponse.json({ ok: true, type: 'agent_reply', conversationId: conv.id, messageId: saved?.id });
      }
      // Unbound topic — never let the bot answer unrelated support threads.
      return NextResponse.json({ ok: true, type: 'unbound_topic_ignored' });
    }

    // Messages posted directly in the support group (no topic) aren't chats.
    return NextResponse.json({ ok: true, type: 'support_group_ignored' });
  }

  // Handle callback queries (inline keyboard buttons)
  if (callback_query) {
    try {
      await handleCallbackQuery(client, callback_query);
      return NextResponse.json({ ok: true, type: 'callback_query' });
    } catch (error) {
      console.error('[telegram] callback query error:', (error as Error).message);
      return NextResponse.json({ ok: false, error: 'Callback processing failed' }, { status: 500 });
    }
  }

  // Handle messages
  if (message && message.text && message.chat) {
    const text = message.text.trim();

    // Determine sender identity (handles both regular users and GroupAnonymousBot sender_chat)
    const fromUser = message.from || message.sender_chat;
    if (!fromUser || (fromUser as any).is_bot) {
      return NextResponse.json({ ok: true });
    }

    if (isCommand(text)) {
      const parsed = extractCommand(text);
      if (!parsed) {
        return NextResponse.json({ ok: true });
      }

      // Strip leading / and @botname suffix, e.g. "/start@Viztr_bot" -> "start"
      const commandName = parsed.command.replace(/^\//, '').split('@')[0].toLowerCase();

      // Route to registered command handler
      if (isKnownCommand(commandName)) {
        const handler = getCommandHandler(commandName);
        if (handler) {
          try {
            await handler({
              client,
              chatId: message.chat.id,
              from: {
                id: (fromUser as { id: number }).id,
                first_name: (fromUser as { first_name?: string; title?: string }).first_name || (fromUser as { title?: string }).title,
                username: (fromUser as { username?: string }).username,
              },
              messageId: message.message_id,
            });
            return NextResponse.json({ ok: true, type: 'command', command: commandName });
          } catch (error) {
            console.error(`[telegram] command handler ${commandName} error:`, (error as Error).message);
            return NextResponse.json({ ok: false, error: 'Command handler failed' }, { status: 500 });
          }
        }
      }

      // Unknown command - helpful response, no escalation ticket
      try {
        await client.sendMessage(
          message.chat.id,
          `Unknown command: ${parsed.command}. Use /help to see available commands.`
        );
        return NextResponse.json({ ok: true, type: 'unknown_command' });
      } catch (error) {
        console.error('[telegram] unknown command reply error:', (error as Error).message);
        return NextResponse.json({ ok: false, error: 'Failed to send response' }, { status: 500 });
      }
    }

    // Regular message - route to AI agent (escalation only for genuine enquiries)
    try {
      const reply = await getViztrAgentReply(text, {
        userId: String(fromUser.id),
        provider: 'telegram',
        conversationId: String(message.chat.id),
        escalateIfNoAnswer: true,
      });
      await client.sendMessage(message.chat.id, reply.text);
      return NextResponse.json({ ok: true, type: 'message', escalated: reply.escalated });
    } catch (error) {
      console.error('[telegram] agent reply error:', (error as Error).message);
      return NextResponse.json({ ok: false, error: 'Agent reply failed' }, { status: 500 });
    }
  }

  // Non-message, non-callback update - ack
  return NextResponse.json({ ok: true });
}
