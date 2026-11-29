import 'server-only';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * Central access to server configuration. Nothing here is ever sent to the browser.
 *
 * The app tries hard to work with whatever is already configured on the hosting platform:
 * common alternative variable names, a service-account JSON (as a variable or as a Render
 * "Secret File" in /etc/secrets) and an existing GEMINI_API_KEY from Google AI Studio.
 */
const read = (...names: string[]) => {
  for (const name of names) {
    const v = process.env[name];
    if (v && v.trim() !== '') return v.trim();
  }
  return undefined;
};

type ServiceAccount = { project_id?: string; client_email?: string; private_key?: string };

function parseServiceAccount(raw: string | undefined): ServiceAccount | undefined {
  if (!raw) return undefined;
  for (const candidate of [raw, (() => { try { return Buffer.from(raw, 'base64').toString('utf8'); } catch { return ''; } })()]) {
    try {
      const json = JSON.parse(candidate) as ServiceAccount & { type?: string };
      if (json.client_email && json.private_key) return json;
    } catch {
      /* not JSON */
    }
  }
  return undefined;
}

function serviceAccountFromFiles(): ServiceAccount | undefined {
  const explicit = read('GOOGLE_APPLICATION_CREDENTIALS', 'FIREBASE_SERVICE_ACCOUNT_PATH');
  const files: string[] = [];
  if (explicit && existsSync(explicit)) files.push(explicit);
  // Render "Secret Files" are mounted here (and in the app root).
  for (const dir of ['/etc/secrets', process.cwd()]) {
    try {
      for (const f of readdirSync(dir)) if (f.endsWith('.json') && /service|firebase|admin|credential|key/i.test(f)) files.push(path.join(dir, f));
    } catch {
      /* directory does not exist */
    }
  }
  for (const f of files) {
    try {
      const sa = parseServiceAccount(readFileSync(f, 'utf8'));
      if (sa) return sa;
    } catch {
      /* unreadable */
    }
  }
  return undefined;
}

let saCache: ServiceAccount | null | undefined;
function serviceAccount(): ServiceAccount | undefined {
  if (saCache !== undefined) return saCache ?? undefined;
  saCache =
    parseServiceAccount(read('FIREBASE_SERVICE_ACCOUNT', 'FIREBASE_SERVICE_ACCOUNT_KEY', 'FIREBASE_SERVICE_ACCOUNT_JSON', 'FIREBASE_ADMIN_SDK', 'FIREBASE_ADMIN_CREDENTIALS', 'FIREBASE_CREDENTIALS', 'GOOGLE_SERVICE_ACCOUNT', 'GOOGLE_APPLICATION_CREDENTIALS_JSON', 'GOOGLE_CREDENTIALS')) ??
    serviceAccountFromFiles() ??
    null;
  return saCache ?? undefined;
}

const sa = serviceAccount();
const projectId = read('FIREBASE_PROJECT_ID', 'FIREBASE_ADMIN_PROJECT_ID', 'NEXT_PUBLIC_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_PROJECT_ID', 'REACT_APP_FIREBASE_PROJECT_ID', 'GCLOUD_PROJECT', 'GOOGLE_CLOUD_PROJECT') ?? sa?.project_id;
const privateKey = (read('FIREBASE_PRIVATE_KEY', 'FIREBASE_ADMIN_PRIVATE_KEY') ?? sa?.private_key)?.replace(/\\n/g, '\n').replace(/^"|"$/g, '');
const geminiKey = read('GEMINI_API_KEY', 'GOOGLE_API_KEY', 'GOOGLE_AI_API_KEY', 'GOOGLE_GENERATIVE_AI_API_KEY', 'GOOGLE_AI_STUDIO_API_KEY');
const openRouterKey = read('AI_API_KEY', 'OPENROUTER_API_KEY');
const aiProvider: 'openrouter' | 'gemini' | 'custom' | 'none' = read('AI_BASE_URL')
  ? 'custom'
  : openRouterKey
    ? 'openrouter'
    : geminiKey
      ? 'gemini'
      : 'none';

const list = (v: string | undefined, fallback: string) => (v ?? fallback).split(',').map((s) => s.trim()).filter(Boolean);

export const env = {
  firebase: {
    projectId,
    clientEmail: read('FIREBASE_CLIENT_EMAIL', 'FIREBASE_ADMIN_CLIENT_EMAIL') ?? sa?.client_email,
    privateKey,
    storageBucket: read('FIREBASE_STORAGE_BUCKET', 'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET', 'VITE_FIREBASE_STORAGE_BUCKET', 'REACT_APP_FIREBASE_STORAGE_BUCKET')?.replace(/^gs:\/\//, ''),
    webApiKey: read('FIREBASE_WEB_API_KEY', 'FIREBASE_API_KEY', 'NEXT_PUBLIC_FIREBASE_API_KEY', 'VITE_FIREBASE_API_KEY', 'REACT_APP_FIREBASE_API_KEY'),
  },
  /** Explicit APP_SECRET, otherwise derived from the (secret) service-account key so nothing extra must be set. */
  appSecret: read('APP_SECRET') ?? (privateKey ? createHash('sha256').update(`app-secret:v1:${privateKey}`).digest('hex') : undefined),
  appUrl: read('APP_URL', 'RENDER_EXTERNAL_URL'),
  adminEmails: (read('ADMIN_EMAILS', 'ADMIN_EMAIL') ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  ai: {
    provider: aiProvider,
    baseUrl:
      read('AI_BASE_URL') ??
      (aiProvider === 'gemini' ? 'https://generativelanguage.googleapis.com/v1beta/openai' : 'https://openrouter.ai/api/v1'),
    apiKey: read('AI_API_KEY', 'OPENROUTER_API_KEY') ?? geminiKey,
    /** Comma separated, first = preferred. For Gemini an empty list means "pick the newest Flash model automatically". */
    textModels: aiProvider === 'gemini'
      ? list(read('AI_TEXT_MODELS', 'GEMINI_MODEL'), '')
      : list(read('AI_TEXT_MODELS'), 'qwen/qwen3.8-27b:free,qwen/qwen-2.5-72b-instruct:free'),
    visionModels: aiProvider === 'gemini'
      ? list(read('AI_VISION_MODELS', 'GEMINI_MODEL'), '')
      : list(read('AI_VISION_MODELS'), 'qwen/qwen3.8-27b:free,qwen/qwen2.5-vl-72b-instruct:free'),
    dailyLimitPerUser: Number(read('AI_DAILY_LIMIT') ?? 40),
  },
  stripeSecretKey: read('STRIPE_SECRET_KEY', 'STRIPE_API_KEY', 'STRIPE_SECRET', 'STRIPE_KEY', 'STRIPE_RESTRICTED_KEY'),
  isProd: process.env.NODE_ENV === 'production',
};

export type ConfigCheck = { key: string; ok: boolean; required: boolean; hint: string };

export function configStatus(): ConfigCheck[] {
  const f = env.firebase;
  return [
    { key: 'FIREBASE_PROJECT_ID', ok: !!f.projectId, required: true, hint: 'Firebase projekt (alebo súbor servisného účtu)' },
    { key: 'FIREBASE_CLIENT_EMAIL / FIREBASE_PRIVATE_KEY', ok: !!f.clientEmail && !!f.privateKey, required: true, hint: 'Servisný účet: premenné, FIREBASE_SERVICE_ACCOUNT (JSON) alebo Secret File v Renderi' },
    { key: 'FIREBASE_WEB_API_KEY', ok: !!f.webApiKey, required: true, hint: 'Firebase → Nastavenia projektu → Web API Key (príp. NEXT_PUBLIC_FIREBASE_API_KEY)' },
    { key: 'ADMIN_EMAILS', ok: env.adminEmails.length > 0, required: true, hint: 'Váš e-mail administrátora' },
    { key: 'FIREBASE_STORAGE_BUCKET', ok: true, required: false, hint: f.storageBucket ? f.storageBucket : 'zistí sa automaticky' },
    { key: 'AI (GEMINI_API_KEY / AI_API_KEY)', ok: env.ai.provider !== 'none', required: false, hint: env.ai.provider === 'gemini' ? 'Google AI Studio (Gemini)' : env.ai.provider === 'openrouter' ? 'OpenRouter (Qwen)' : 'Kľúč z Google AI Studio alebo OpenRouter' },
    { key: 'STRIPE_SECRET_KEY', ok: !!env.stripeSecretKey, required: false, hint: 'Stripe kľúč (stačí len na čítanie)' },
  ];
}

export const isConfigured = () => configStatus().every((c) => c.ok || !c.required);
