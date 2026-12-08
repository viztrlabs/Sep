export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { applyRateLimit } from '@/lib/rate-limit';
import {
  generateGeminiContent,
  generateGeminiContentStream,
  normalizeGeminiError,
} from '@/lib/gemini';

const GeminiRequestSchema = z.object({
  prompt: z.string().trim().min(1, 'Prompt is required').max(8000, 'Prompt is too long'),
  systemInstruction: z.string().trim().max(4000).optional(),
  model: z.string().trim().max(80).optional(),
  stream: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const limited = await applyRateLimit(req, { limit: 30, window: '60 s' });
  if (limited) return limited;

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = GeminiRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid request payload' },
      { status: 400 }
    );
  }

  const { prompt, systemInstruction, model, stream } = parsed.data;

  if (stream) {
    try {
      const { stream: chunkStream, model: resolvedModel } = await generateGeminiContentStream({
        prompt,
        systemInstruction,
        model,
      });

      const encoder = new TextEncoder();
      const readable = new ReadableStream({
        async start(controller) {
          try {
            for await (const chunk of chunkStream) {
              const text = chunk.text ?? '';
              if (text) {
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ text, model: resolvedModel })}\n\n`)
                );
              }
            }
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
          } catch (err) {
            const normalized = normalizeGeminiError(err);
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ error: normalized.message, status: normalized.status })}\n\n`
              )
            );
          } finally {
            controller.close();
          }
        },
      });

      return new Response(readable, {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
        },
      });
    } catch (err) {
      const normalized = normalizeGeminiError(err);
      return NextResponse.json({ error: normalized.message }, { status: normalized.status });
    }
  }

  try {
    const result = await generateGeminiContent({
      prompt,
      systemInstruction,
      model,
    });
    return NextResponse.json({ text: result.text, model: result.model });
  } catch (err) {
    const normalized = normalizeGeminiError(err);
    return NextResponse.json({ error: normalized.message }, { status: normalized.status });
  }
}
