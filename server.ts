import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import {
  GeminiServiceError,
  checkGeminiServerStatus,
  generateMusicAnalysisWithGemini,
  normalizeGeminiError,
  researchTrendingSeoWithGemini,
  transcribeAudioWithGemini,
} from './backend/gemini-music-assistant.ts';

const PORT = Number.parseInt(process.env.PORT || '3000', 10) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function getCallerId(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  const ip = typeof fwd === 'string' ? fwd.split(',')[0].trim() : req.socket.remoteAddress || 'local';
  return ip.slice(0, 64);
}

function sendGeminiError(res: express.Response, err: unknown) {
  const normalized = err instanceof GeminiServiceError ? err : normalizeGeminiError(err);
  res.status(normalized.status).json({
    error: normalized.message,
    code: normalized.code,
  });
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Small limit for metadata & SEO routes; larger explicit limit for opt-in audio transcription
  app.use('/api/gemini/transcribe', express.json({ limit: '14mb' }));
  app.use('/api', express.json({ limit: '512kb' }));

  // Server health & Gemini readiness (never leaks API key values)
  app.get('/api/gemini/status', (_req, res) => {
    res.json(checkGeminiServerStatus());
  });

  app.post('/api/gemini/music-analyze', async (req, res) => {
    try {
      const result = await generateMusicAnalysisWithGemini(req.body ?? {}, getCallerId(req));
      res.json(result);
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  app.post('/api/gemini/seo-research', async (req, res) => {
    try {
      const result = await researchTrendingSeoWithGemini(req.body ?? {}, getCallerId(req));
      res.json(result);
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  app.post('/api/gemini/transcribe', async (req, res) => {
    try {
      const result = await transcribeAudioWithGemini(req.body ?? {}, getCallerId(req));
      res.json(result);
    } catch (err) {
      sendGeminiError(res, err);
    }
  });

  // Catch unknown /api routes cleanly as JSON (never SPA HTML)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SAINIWALAA Studio server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
