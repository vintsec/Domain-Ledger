import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  handleAiChat,
  handleAiDomainFinder,
  handleAiDomainSuggestions,
  handleAiHealth,
  handleAiLivePrices,
  handleAiLogs,
  handleBulkCheckDomain,
  handleCheckDomain,
  handleHealth,
  handleLivePrices,
  handleWhois,
} from './server/domainApi.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (_req, res) => {
  res.json(handleHealth(process.env));
});

app.get('/api/ai-health', (_req, res) => {
  res.json(handleAiHealth(process.env));
});

app.get('/api/ai-logs', (_req, res) => {
  res.json(handleAiLogs());
});

app.post('/api/ai/chat', async (req, res) => {
  try {
    const result = await handleAiChat(req.body, process.env);
    res.status(result.httpStatus || (result.ok ? 200 : 502)).json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to complete AI chat request.';
    res.status(500).json({ ok: false, error: msg, httpStatus: 500 });
  }
});

app.post('/api/ai-suggestions', async (req, res) => {
  try {
    const result = await handleAiDomainSuggestions(req.body, process.env);
    res.status(result.httpStatus || (result.ok ? 200 : 502)).json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to generate AI domain suggestions.';
    res.status(500).json({ ok: false, error: msg, httpStatus: 500 });
  }
});

app.post('/api/ai-domain-finder', async (req, res) => {
  try {
    const result = await handleAiDomainFinder(req.body, process.env);
    res.status(result.httpStatus || (result.ok ? 200 : 502)).json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to complete AI domain finder request.';
    res.status(500).json({ ok: false, error: msg, httpStatus: 500 });
  }
});

app.post('/api/bulk-check', async (req, res) => {
  try {
    const result = await handleBulkCheckDomain(req.body, process.env);
    res.status(result.status).json(result.data);
  } catch {
    res.status(500).json({ error: 'Unable to complete bulk availability check.' });
  }
});

app.post('/api/check-domain', async (req, res) => {
  try {
    const result = await handleCheckDomain(req.body?.query, req.body?.tlds, process.env);
    res.status(result.status).json(result.data);
  } catch {
    res.status(500).json({ error: 'Unable to complete domain availability check.' });
  }
});

app.get('/api/whois', async (req, res) => {
  try {
    const domain = typeof req.query?.domain === 'string' ? req.query.domain : '';
    const result = await handleWhois(domain, process.env);
    res.status(result.status).json(result.data);
  } catch {
    res.status(500).json({ error: 'Unable to fetch WHOIS record.' });
  }
});

app.get('/api/live-prices', async (req, res) => {
  try {
    const tld = typeof req.query?.tld === 'string' ? req.query.tld : '.com';
    const refresh = req.query?.refresh === 'true' || req.query?.refresh === '1';
    const result = await handleLivePrices(tld, refresh);
    res.status(result.status).json(result.data);
  } catch {
    res.status(500).json({ error: 'Unable to fetch live registrar prices.' });
  }
});

app.post('/api/ai-live-prices', async (req, res) => {
  try {
    const result = await handleAiLivePrices(req.body, process.env);
    res.status(result.status).json(result.data);
  } catch {
    res.status(500).json({ error: 'Unable to complete AI live registrar price verification.' });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vitePkg = 'vite';
    const { createServer: createViteServer } = await import(/* @vite-ignore */ vitePkg);
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DomainLedger server listening on http://localhost:${PORT}`);
  });
}

startServer();

export default app;
