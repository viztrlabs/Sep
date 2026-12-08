import {
  DEFAULT_GEMINI_MODEL,
  generateGeminiContent,
  isGeminiConfigured,
} from '@/lib/gemini';

export interface ViztrAgentContext {
  userId?: string;
  provider?: string;
  conversationId?: string;
  escalateIfNoAnswer?: boolean;
}

export interface ViztrAgentReply {
  text: string;
  reply: string;
  model: string;
  simulated: boolean;
  escalated: boolean;
  shouldHandoff?: boolean;
  ticketId?: string;
  suggestions?: string[];
  sources?: Array<{ title: string; url: string }>;
}

const VIZTR_SYSTEM_INSTRUCTION = [
  'You are the VizTR Studio Desk concierge for VizTR, an architectural visualization studio and spatial XR platform.',
  'VizTR operates two specialized divisions:',
  '1. VizTR Studio: Exterior & Interior Still Renders, Architectural Walkthrough & Animation films, 3D Floorplans, and Product/Material Visualization.',
  '2. VizTR XR World: WebXR interactive spaces, WebAR mobile previews, Virtual Reality headset builds, 360° Virtual Tours (with floorplan radar, hotspots, and day-to-dusk lighting), and VizSplat browser-native Gaussian Splat scenes.',
  'Respond in concise, grounded, plain architectural studio prose (2-4 sentences).',
  'Never invent fake prices or unverified guarantees; direct commission pricing or scope requests to /request-quote or suggest clicking Producer to connect with a VizTR producer.',
].join(' ');

function buildSuggestions(message: string): string[] {
  const q = message.toLowerCase();
  if (q.includes('price') || q.includes('quote') || q.includes('cost') || q.includes('timeline')) {
    return ['Request Quote', 'Book Consultation'];
  }
  if (q.includes('xr') || q.includes('vr') || q.includes('tour') || q.includes('splat')) {
    return ['Explore XR World', '360° Virtual Tour'];
  }
  return ['Explore Studio', 'Explore XR World', 'Request Quote'];
}

export async function getViztrAgentReply(
  message: string,
  _context?: ViztrAgentContext
): Promise<ViztrAgentReply> {
  const cleaned = (message || '').trim();
  const suggestions = buildSuggestions(cleaned);
  const lower = cleaned.toLowerCase();
  const wantsHuman =
    lower.includes('human') ||
    lower.includes('producer') ||
    lower.includes('quote') ||
    lower.includes('call me');

  const { text, model } = await generateGeminiContent({
    prompt: cleaned,
    systemInstruction: VIZTR_SYSTEM_INSTRUCTION,
    model: DEFAULT_GEMINI_MODEL,
  });

  return {
    text,
    reply: text,
    model,
    simulated: false,
    escalated: false,
    shouldHandoff: wantsHuman,
    suggestions,
    sources: [],
  };
}

export function isViztrAgentLive(): boolean {
  return isGeminiConfigured();
}
