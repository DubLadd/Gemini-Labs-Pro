import { getAISettings } from './aiConfig';

export interface GeminiGenerateRequest {
  prompt: string;
  model?: string;
  systemInstruction?: string;
  useGoogleSearch?: boolean;
  responseMimeType?: 'application/json' | 'text/plain';
}

export interface GeminiSource {
  title: string;
  uri: string;
}

export interface GeminiGenerateResponse {
  text: string;
  sources: GeminiSource[];
  model?: string;
}

export async function generateGeminiContent(
  request: GeminiGenerateRequest
): Promise<GeminiGenerateResponse> {
  const settings = getAISettings();
  if (!settings.geminiEnabled) {
    throw new Error('Gemini AI Engine is disabled in Settings.');
  }

  const res = await fetch('/api/gemini/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Gemini API request failed (${res.status})`);
  }

  return {
    text: data.text || '',
    sources: Array.isArray(data.sources) ? data.sources : [],
    model: data.model,
  };
}

export async function streamGeminiContent(
  request: GeminiGenerateRequest,
  onChunk: (chunk: { text: string; sources: GeminiSource[] }) => void
): Promise<void> {
  const settings = getAISettings();
  if (!settings.geminiEnabled) {
    throw new Error('Gemini AI Engine is disabled in Settings.');
  }

  const res = await fetch('/api/gemini/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });

  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Gemini streaming failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split('\n\n');
    buffer = events.pop() || '';

    for (const evt of events) {
      const line = evt.split('\n').find((l) => l.startsWith('data: '));
      if (!line) continue;
      const payload = JSON.parse(line.slice(6));
      if (payload.error) {
        throw new Error(payload.error);
      }
      if (payload.done) return;
      onChunk({
        text: payload.text || '',
        sources: Array.isArray(payload.sources) ? payload.sources : [],
      });
    }
  }
}

export function createGeminiLiveSocket(options?: {
  voice?: string;
  systemInstruction?: string;
}): WebSocket {
  const settings = getAISettings();
  if (!settings.geminiEnabled) {
    throw new Error('Gemini AI Engine is disabled in Settings.');
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const params = new URLSearchParams();
  if (options?.voice) params.set('voice', options.voice);
  if (options?.systemInstruction) params.set('systemInstruction', options.systemInstruction);
  const query = params.toString();
  const url = `${protocol}//${window.location.host}/api/gemini/live${query ? `?${query}` : ''}`;
  return new WebSocket(url);
}
