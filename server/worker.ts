import {
  type DomainApiEnv,
  handleAiChat,
  handleAiDomainFinder,
  handleAiDomainSuggestions,
  handleAiHealth,
  handleAiLivePrices,
  handleAiLogs,
  handleAiTestProviders,
  handleBulkCheckDomain,
  handleCheckDomain,
  handleHealth,
  handleLivePrices,
  handleWhois,
} from './domainApi.ts';
import { handleExpiryLookup, handleBulkExpiry } from './expiryApi.ts';

export interface Env extends DomainApiEnv {
  ASSETS?: { fetch: typeof fetch };
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type',
        },
      });
    }

    const url = new URL(request.url);
    const pathname = url.pathname;

    try {
      if (pathname === '/api/ai-health' && request.method === 'GET') {
        return jsonResponse(handleAiHealth(env));
      }

      if (pathname === '/api/ai-test-providers' && request.method === 'GET') {
        const result = await handleAiTestProviders(env);
        return jsonResponse(result);
      }

      if (pathname === '/api/health' && request.method === 'GET') {
        return jsonResponse(handleHealth(env));
      }

      if (pathname === '/api/ai-logs' && request.method === 'GET') {
        return jsonResponse(handleAiLogs());
      }

      if (pathname === '/api/check-domain' && request.method === 'POST') {
        const body = (await request.json().catch(() => ({}))) as {
          query?: unknown;
          tlds?: unknown;
        };
        const result = await handleCheckDomain(body.query, body.tlds, env);
        return jsonResponse(result.data, result.status);
      }

      if (pathname === '/api/whois' && request.method === 'GET') {
        const domain = url.searchParams.get('domain') || '';
        const result = await handleWhois(domain, env);
        return jsonResponse(result.data, result.status);
      }

      if (pathname === '/api/expiry' && request.method === 'GET') {
        const domain = url.searchParams.get('domain') || '';
        const result = await handleExpiryLookup(domain);
        return jsonResponse(result.data, result.status);
      }

      if (pathname === '/api/expiry/bulk' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const result = await handleBulkExpiry(body);
        return jsonResponse(result.data, result.status);
      }

      if (pathname === '/api/live-prices' && request.method === 'GET') {
        const tld = url.searchParams.get('tld') || '.com';
        const refresh =
          url.searchParams.get('refresh') === 'true' ||
          url.searchParams.get('refresh') === '1';
        const result = await handleLivePrices(tld, refresh);
        return jsonResponse(result.data, result.status);
      }

      if (pathname === '/api/ai-live-prices' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const result = await handleAiLivePrices(body, env);
        return jsonResponse(result.data, result.status);
      }

      if (pathname === '/api/ai/chat' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const result = await handleAiChat(body, env);
        return jsonResponse(result, result.httpStatus || (result.ok ? 200 : 502));
      }

      if (pathname === '/api/ai-suggestions' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const result = await handleAiDomainSuggestions(body, env);
        return jsonResponse(result, result.httpStatus || (result.ok ? 200 : 502));
      }

      if (pathname === '/api/ai-domain-finder' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const result = await handleAiDomainFinder(body, env);
        return jsonResponse(result, result.httpStatus || (result.ok ? 200 : 502));
      }

      if (pathname === '/api/bulk-check' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const result = await handleBulkCheckDomain(body, env);
        return jsonResponse(result.data, result.status);
      }

      if (pathname.startsWith('/api/')) {
        return jsonResponse({ error: 'Endpoint not found' }, 404);
      }

      if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
        return await env.ASSETS.fetch(request);
      }

      return new Response('Not Found', { status: 404 });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Internal Server Error';
      return jsonResponse({ error: msg }, 500);
    }
  },
};
