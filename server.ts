import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality } from '@google/genai';
import type { GenerateContentConfig, LiveServerMessage } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const SUPPORTED_MODELS: Record<string, string> = {
  'gemini-4-hydrogen': 'gemini-4-hydrogen',
  'gemini-3.1-flash-lite': 'gemini-3.1-flash-lite',
  'gemini-3.5-flash': 'gemini-4-hydrogen',
  'gemini-3.8-flash': 'gemini-4-hydrogen',
  'gemini-2.5-flash': 'gemini-4-hydrogen',
  'gemini-3-flash': 'gemini-4-hydrogen',
  'gemini-flash': 'gemini-4-hydrogen',
};

function resolveModel(requested?: unknown): string {
  if (typeof requested !== 'string' || !requested.trim()) {
    return 'gemini-4-hydrogen';
  }
  return SUPPORTED_MODELS[requested.trim()] || 'gemini-4-hydrogen';
}

function getGeminiClients(): { ai: GoogleGenAI; liveAi: GoogleGenAI } {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw Object.assign(
      new Error('GEMINI_API_KEY is not configured on the server. Set it in Settings > Secrets.'),
      { status: 503 }
    );
  }

  if (!cachedClients || cachedClients.key !== apiKey) {
    cachedClients = {
      key: apiKey,
      ai: new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      }),
      liveAi: new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      }),
    };
  }

  return { ai: cachedClients.ai, liveAi: cachedClients.liveAi };
}

let cachedClients: { key: string; ai: GoogleGenAI; liveAi: GoogleGenAI } | null = null;

function extractErrorDetails(err: unknown): { status: number; message: string } {
  const anyErr = err as { status?: number; code?: number; message?: string };
  const status =
    typeof anyErr?.status === 'number' && anyErr.status >= 400 && anyErr.status < 600
      ? anyErr.status
      : typeof anyErr?.code === 'number' && anyErr.code >= 400 && anyErr.code < 600
      ? anyErr.code
      : 500;
  const message =
    err instanceof Error && err.message
      ? err.message
      : 'Upstream Gemini API request failed.';
  return { status, message };
}

function extractSources(response: any): { title: string; uri: string }[] {
  const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  return chunks
    .filter((chunk: any) => chunk?.web?.uri && chunk?.web?.title)
    .map((chunk: any) => ({ title: String(chunk.web.title), uri: String(chunk.web.uri) }));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health check route
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  // Standard & grounded text generation endpoint
  app.post('/api/gemini/generate', async (req: Request, res: Response) => {
    try {
      const { prompt, model, systemInstruction, useGoogleSearch, responseMimeType } = req.body ?? {};
      if (typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'A non-empty prompt string is required.' });
        return;
      }
      if (prompt.length > 100000) {
        res.status(400).json({ error: 'Prompt exceeds maximum allowed length.' });
        return;
      }

      const { ai } = getGeminiClients();
      const resolvedModel = resolveModel(model);
      const config: GenerateContentConfig = {};

      if (typeof systemInstruction === 'string' && systemInstruction.trim()) {
        config.systemInstruction = systemInstruction.trim();
      }
      if (useGoogleSearch === true) {
        config.tools = [{ googleSearch: {} }];
      }
      if (responseMimeType === 'application/json' || responseMimeType === 'text/plain') {
        config.responseMimeType = responseMimeType;
      }

      const response = await ai.models.generateContent({
        model: resolvedModel,
        contents: prompt,
        config: Object.keys(config).length > 0 ? config : undefined,
      });

      const text = response.text ?? '';
      const sources = extractSources(response);

      res.json({ text, sources, model: resolvedModel });
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      console.error('[/api/gemini/generate] Error:', message);
      res.status(status).json({ error: message });
    }
  });

  // Server-Sent Events (SSE) streaming endpoint
  app.post('/api/gemini/stream', async (req: Request, res: Response) => {
    let closed = false;
    req.on('close', () => {
      closed = true;
    });

    try {
      const { prompt, model, systemInstruction, useGoogleSearch } = req.body ?? {};
      if (typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'A non-empty prompt string is required.' });
        return;
      }
      if (prompt.length > 100000) {
        res.status(400).json({ error: 'Prompt exceeds maximum allowed length.' });
        return;
      }

      const { ai } = getGeminiClients();
      const resolvedModel = resolveModel(model);
      const config: GenerateContentConfig = {};

      if (typeof systemInstruction === 'string' && systemInstruction.trim()) {
        config.systemInstruction = systemInstruction.trim();
      }
      if (useGoogleSearch === true) {
        config.tools = [{ googleSearch: {} }];
      }

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const streamResponse = await ai.models.generateContentStream({
        model: resolvedModel,
        contents: prompt,
        config: Object.keys(config).length > 0 ? config : undefined,
      });

      for await (const chunk of streamResponse) {
        if (closed) break;
        const text = chunk.text ?? '';
        const sources = extractSources(chunk);
        res.write(`data: ${JSON.stringify({ text, sources })}\n\n`);
      }

      if (!closed) {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      }
    } catch (err) {
      const { status, message } = extractErrorDetails(err);
      console.error('[/api/gemini/stream] Error:', message);
      if (!res.headersSent) {
        res.status(status).json({ error: message });
      } else if (!closed) {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.end();
      }
    }
  });

  const server = http.createServer(app);

  // Live API WebSocket bridge (/api/gemini/live) using noServer so Vite HMR upgrades are never intercepted
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    try {
      const pathname = new URL(
        request.url || '/',
        `http://${request.headers.host || 'localhost'}`
      ).pathname;
      if (pathname === '/api/gemini/live') {
        wss.handleUpgrade(request, socket, head, (clientWs) => {
          wss.emit('connection', clientWs, request);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', async (clientWs: WebSocket, req: http.IncomingMessage) => {
    let liveSession: { sendRealtimeInput: (input: any) => void; close: () => void } | null = null;

    try {
      const requestUrl = new URL(req.url || '/api/gemini/live', `http://${req.headers.host || 'localhost'}`);
      const voiceName = requestUrl.searchParams.get('voice') || 'Zephyr';
      const systemInstruction =
        requestUrl.searchParams.get('systemInstruction') || 'You are a helpful AI assistant inside Labs OS.';

      const { liveAi } = getGeminiClients();

      liveSession = await liveAi.live.connect({
        model: 'gemini-4-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction,
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;

            const content = message.serverContent;
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
              if (part.text) {
                clientWs.send(JSON.stringify({ text: part.text }));
              }
            }
            if (content?.inputTranscription?.text) {
              clientWs.send(JSON.stringify({ inputTranscript: content.inputTranscription.text }));
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(JSON.stringify({ outputTranscript: content.outputTranscription.text }));
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
            if (content?.turnComplete) {
              clientWs.send(JSON.stringify({ turnComplete: true }));
            }
          },
          onerror: (event: any) => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(
                JSON.stringify({ error: event?.message || 'Gemini Live API session error.' })
              );
            }
          },
          onclose: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          },
        },
      });

      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ ready: true }));
      }
    } catch (err) {
      const { message } = extractErrorDetails(err);
      console.error('[/api/gemini/live] Connection error:', message);
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ error: message }));
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (rawData) => {
      if (!liveSession) return;
      try {
        const parsed = JSON.parse(rawData.toString());
        if (typeof parsed.audio === 'string') {
          liveSession.sendRealtimeInput({
            audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        }
        if (typeof parsed.video === 'string') {
          liveSession.sendRealtimeInput({
            video: { data: parsed.video, mimeType: 'image/jpeg' },
          });
        }
        if (typeof parsed.text === 'string' && parsed.text.trim()) {
          liveSession.sendRealtimeInput({
            text: parsed.text,
          });
        }
      } catch (err) {
        console.warn('[/api/gemini/live] Invalid client message:', err);
      }
    });

    clientWs.on('close', () => {
      try {
        liveSession?.close();
      } catch {
        // Ignore close errors
      }
      liveSession = null;
    });
  });

  // Mount Vite middleware in development or serve built static bundle in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !disableHmr,
        ws: { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Labs OS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Labs OS server:', err);
  process.exit(1);
});
