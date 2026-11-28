import 'server-only';

/** Central access to server configuration. Nothing here is ever sent to the browser. */
const read = (name: string) => {
  const v = process.env[name];
  return v && v.trim() !== '' ? v.trim() : undefined;
};

export const env = {
  firebase: {
    projectId: read('FIREBASE_PROJECT_ID'),
    clientEmail: read('FIREBASE_CLIENT_EMAIL'),
    privateKey: read('FIREBASE_PRIVATE_KEY')?.replace(/\\n/g, '\n'),
    storageBucket: read('FIREBASE_STORAGE_BUCKET'),
    webApiKey: read('FIREBASE_WEB_API_KEY'),
  },
  appSecret: read('APP_SECRET'),
  appUrl: read('APP_URL'),
  adminEmails: (read('ADMIN_EMAILS') ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  ai: {
    baseUrl: read('AI_BASE_URL') ?? 'https://openrouter.ai/api/v1',
    apiKey: read('AI_API_KEY'),
    /** Comma separated, first = preferred. OpenRouter falls back to the next model automatically. */
    textModels: (read('AI_TEXT_MODELS') ?? 'qwen/qwen3.8-27b:free,qwen/qwen-2.5-72b-instruct:free')
      .split(',').map((s) => s.trim()).filter(Boolean),
    visionModels: (read('AI_VISION_MODELS') ?? 'qwen/qwen3.8-27b:free,qwen/qwen2.5-vl-72b-instruct:free')
      .split(',').map((s) => s.trim()).filter(Boolean),
    dailyLimitPerUser: Number(read('AI_DAILY_LIMIT') ?? 40),
  },
  stripeSecretKey: read('STRIPE_SECRET_KEY'),
  isProd: process.env.NODE_ENV === 'production',
};

export type ConfigCheck = { key: string; ok: boolean; required: boolean; hint: string };

export function configStatus(): ConfigCheck[] {
  const f = env.firebase;
  return [
    { key: 'FIREBASE_PROJECT_ID', ok: !!f.projectId, required: true, hint: 'Firebase konzola → Nastavenia projektu' },
    { key: 'FIREBASE_CLIENT_EMAIL', ok: !!f.clientEmail, required: true, hint: 'Zo súboru servisného účtu (client_email)' },
    { key: 'FIREBASE_PRIVATE_KEY', ok: !!f.privateKey, required: true, hint: 'Zo súboru servisného účtu (private_key)' },
    { key: 'FIREBASE_STORAGE_BUCKET', ok: !!f.storageBucket, required: true, hint: 'napr. projekt.firebasestorage.app' },
    { key: 'FIREBASE_WEB_API_KEY', ok: !!f.webApiKey, required: true, hint: 'Nastavenia projektu → Web API Key' },
    { key: 'APP_SECRET', ok: !!env.appSecret && env.appSecret.length >= 32, required: true, hint: 'Náhodný reťazec, min. 32 znakov' },
    { key: 'ADMIN_EMAILS', ok: env.adminEmails.length > 0, required: true, hint: 'E-mail(y) administrátora, oddelené čiarkou' },
    { key: 'AI_API_KEY', ok: !!env.ai.apiKey, required: false, hint: 'OpenRouter API kľúč (bezplatný)' },
    { key: 'STRIPE_SECRET_KEY', ok: !!env.stripeSecretKey, required: false, hint: 'Stripe obmedzený kľúč len na čítanie' },
  ];
}

export const isConfigured = () => configStatus().every((c) => c.ok || !c.required);
