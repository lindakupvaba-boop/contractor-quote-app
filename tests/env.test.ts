import { afterEach, describe, expect, it, vi } from 'vitest';

const saved = { ...process.env };
afterEach(() => {
  process.env = { ...saved };
  vi.resetModules();
});

const sa = { type: 'service_account', project_id: 'demo-x', client_email: 'svc@demo-x.iam.gserviceaccount.com', private_key: '-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----\n' };

describe('env discovery', () => {
  it('reads a service-account JSON (plain or base64) and derives the app secret', async () => {
    process.env.FIREBASE_SERVICE_ACCOUNT = Buffer.from(JSON.stringify(sa)).toString('base64');
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY = 'web-key';
    process.env.ADMIN_EMAIL = 'Owner@Example.sk';
    const { env, isConfigured } = await import('@/lib/env');
    expect(env.firebase.projectId).toBe('demo-x');
    expect(env.firebase.clientEmail).toBe(sa.client_email);
    expect(env.firebase.webApiKey).toBe('web-key');
    expect(env.adminEmails).toEqual(['owner@example.sk']);
    expect(env.appSecret).toHaveLength(64);
    expect(isConfigured()).toBe(true);
  });

  it('uses an existing GEMINI_API_KEY from Google AI Studio', async () => {
    delete process.env.AI_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.AI_BASE_URL;
    process.env.GEMINI_API_KEY = 'g-key';
    const { env } = await import('@/lib/env');
    expect(env.ai.provider).toBe('gemini');
    expect(env.ai.baseUrl).toContain('generativelanguage.googleapis.com');
    expect(env.ai.textModels).toEqual([]);
  });

  it('prefers OpenRouter (Qwen) when its key is set', async () => {
    process.env.GEMINI_API_KEY = 'g-key';
    process.env.OPENROUTER_API_KEY = 'or-key';
    const { env } = await import('@/lib/env');
    expect(env.ai.provider).toBe('openrouter');
    expect(env.ai.textModels[0]).toMatch(/^qwen\//);
  });
});
