import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('Gemini provider', () => {
  it('picks the newest Flash model and falls back to the next one when a model is unavailable', async () => {
    process.env.GEMINI_API_KEY = 'g-key';
    delete process.env.AI_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.AI_BASE_URL;
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith('/models')) {
        return Response.json({ data: [{ id: 'models/gemini-2.5-flash' }, { id: 'models/gemini-3.6-flash' }, { id: 'models/gemini-3.6-flash-lite' }, { id: 'models/gemini-3.6-pro' }] });
      }
      const model = JSON.parse(String(init?.body)).model as string;
      calls.push(model);
      if (model === 'gemini-3.6-flash') return new Response('not found', { status: 404 });
      return Response.json({ choices: [{ message: { content: '{"supplierName":"Lidl","total":"12,30","currency":"EUR","category":"other","confidence":"high"}' } }] });
    }));
    const ai = await import('@/lib/ai');
    expect(await ai.resolveGeminiModels()).toEqual(['gemini-3.6-flash', 'gemini-2.5-flash', 'gemini-flash-latest']);
    const r = await ai.extractReceipt('data:image/jpeg;base64,AAAA');
    expect(r.total).toBe(12.3);
    expect(calls).toEqual(['gemini-3.6-flash', 'gemini-2.5-flash']);
  });
});
