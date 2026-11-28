import 'server-only';
import { z } from 'zod';
import { env } from './env';
import { EXPENSE_CATEGORIES, type Locale } from './types';
import { normalizeUnit } from './units';
import { round2 } from './money';

/**
 * LLM access through an OpenAI-compatible API. Default: OpenRouter free Qwen models
 * (no cost, rate limited by OpenRouter). Any other OpenAI-compatible endpoint works too
 * (e.g. a self-hosted Ollama with a Qwen model: AI_BASE_URL=https://your-server/v1).
 */
export class AiUnavailableError extends Error {}

type Message =
  | { role: 'system' | 'user' | 'assistant'; content: string }
  | { role: 'user'; content: ({ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } })[] };

async function chat(messages: Message[], models: string[], maxTokens = 1800): Promise<string> {
  if (!env.ai.apiKey) throw new AiUnavailableError('AI nie je nakonfigurovaná (AI_API_KEY).');
  const isOpenRouter = env.ai.baseUrl.includes('openrouter.ai');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60_000);
  try {
    const res = await fetch(`${env.ai.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${env.ai.apiKey}`,
        'Content-Type': 'application/json',
        ...(isOpenRouter ? { 'X-Title': 'Klientsky portal' } : {}),
        ...(isOpenRouter && env.appUrl ? { 'HTTP-Referer': env.appUrl } : {}),
      },
      body: JSON.stringify({
        model: models[0],
        ...(isOpenRouter && models.length > 1 ? { models } : {}),
        messages,
        temperature: 0.2,
        max_tokens: maxTokens,
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      console.error('AI error', res.status, detail.slice(0, 500));
      if (res.status === 429) throw new AiUnavailableError('Bezplatný limit AI je momentálne vyčerpaný. Skúste to o chvíľu.');
      throw new AiUnavailableError('AI služba momentálne neodpovedá.');
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new AiUnavailableError('AI vrátila prázdnu odpoveď.');
    return content;
  } catch (err) {
    if (err instanceof AiUnavailableError) throw err;
    console.error('AI request failed', err);
    throw new AiUnavailableError('AI služba momentálne neodpovedá.');
  } finally {
    clearTimeout(timeout);
  }
}

/** Models often wrap JSON in prose or code fences, and "thinking" models add <think> blocks. */
export function extractJson(raw: string): unknown {
  const cleaned = raw.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(?:json)?/g, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) throw new AiUnavailableError('AI nevrátila štruktúrované dáta. Skúste to znova.');
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    throw new AiUnavailableError('AI nevrátila platné dáta. Skúste to znova.');
  }
}

const loose = <T extends z.ZodType>(s: T) => s.optional().catch(undefined);
const looseNum = z.preprocess((v) => (typeof v === 'string' ? Number(v.replace(/[^\d,.-]/g, '').replace(',', '.')) : v), z.number().finite());

const quoteSchema = z.object({
  title: loose(z.string().max(200)),
  customerName: loose(z.string().max(200)),
  customerAddress: loose(z.string().max(300)),
  items: z
    .array(
      z.object({
        description: z.string().min(1).max(500),
        quantity: looseNum.catch(1),
        unit: z.string().max(20).catch('ks'),
        unitPrice: looseNum.catch(0),
        estimated: z.boolean().catch(true),
      }),
    )
    .min(1)
    .max(60),
  inclusions: z.array(z.string().max(300)).max(15).catch([]),
  exclusions: z.array(z.string().max(300)).max(15).catch([]),
  note: loose(z.string().max(1000)),
});
export type AiQuote = z.infer<typeof quoteSchema>;

const LANG = { sk: 'slovenčine', cs: 'češtině' } as const;

export async function draftQuote(notes: string, locale: Locale): Promise<AiQuote> {
  const system = `Si skúsený rozpočtár pre slovenských a českých remeselníkov a živnostníkov (elektrikári, inštalatéri, murári, maliari, obkladači, stolári, záhradníci, IT a iné služby).
Z poznámok remeselníka priprav návrh cenovej ponuky. Odpovedaj VÝHRADNE jedným JSON objektom bez ďalšieho textu:
{"title": string, "customerName": string|null, "customerAddress": string|null,
 "items": [{"description": string, "quantity": number, "unit": "ks"|"hod"|"deň"|"m"|"bm"|"m²"|"m³"|"kg"|"t"|"l"|"km"|"bal"|"súb"|"paušál", "unitPrice": number, "estimated": boolean}],
 "inclusions": string[], "exclusions": string[], "note": string|null}
Pravidlá:
- Píš v ${LANG[locale]}, vecne a zrozumiteľne pre zákazníka.
- Remeselník NIE JE platiteľ DPH: ceny sú konečné, bez DPH, v EUR. DPH nikdy nepripočítavaj.
- Ak cenu uviedol remeselník, použi ju a "estimated": false. Ak cenu neuviedol, odhadni bežnú trhovú cenu na Slovensku a "estimated": true.
- Prácu a materiál uvádzaj ako samostatné položky. Dopravu pridaj len ak je spomenutá.
- "exclusions" sú práce, ktoré ponuka nezahŕňa (chráni remeselníka pred sporom), napr. stavebné úpravy, likvidácia odpadu, revízna správa – len relevantné.
- Nevymýšľaj meno ani adresu zákazníka, ak nie sú v poznámkach (vtedy null).`;
  const raw = await chat(
    [
      { role: 'system', content: system },
      { role: 'user', content: `Poznámky remeselníka:\n"""${notes.slice(0, 4000)}"""` },
    ],
    env.ai.textModels,
  );
  const parsed = quoteSchema.parse(extractJson(raw));
  return {
    ...parsed,
    items: parsed.items.map((i) => ({
      ...i,
      unit: normalizeUnit(i.unit),
      quantity: i.quantity > 0 ? i.quantity : 1,
      unitPrice: round2(Math.max(0, i.unitPrice)),
    })),
  };
}

const receiptSchema = z.object({
  supplierName: z.string().max(200).catch(''),
  supplierIco: loose(z.string().max(20)),
  supplierDic: loose(z.string().max(20)),
  documentNumber: loose(z.string().max(100)),
  ekasaId: loose(z.string().max(100)),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  total: looseNum.catch(0),
  vatAmount: looseNum.optional().catch(undefined),
  currency: z.enum(['EUR', 'CZK']).catch('EUR'),
  category: z.enum(EXPENSE_CATEGORIES).catch('other'),
  description: loose(z.string().max(500)),
  paymentMethod: z.enum(['cash', 'card', 'transfer']).optional().catch(undefined),
  confidence: z.enum(['high', 'medium', 'low']).catch('low'),
});
export type AiReceipt = z.infer<typeof receiptSchema>;

export async function extractReceipt(imageDataUrl: string): Promise<AiReceipt> {
  const system = `Čítaš fotky slovenských a českých pokladničných dokladov (eKasa bločky), faktúr a účteniek pre účtovníčku.
Vráť VÝHRADNE jeden JSON objekt:
{"supplierName": string, "supplierIco": string|null, "supplierDic": string|null, "documentNumber": string|null,
 "ekasaId": string|null, "issueDate": "YYYY-MM-DD"|null, "total": number, "vatAmount": number|null,
 "currency": "EUR"|"CZK", "category": ${JSON.stringify(EXPENSE_CATEGORIES)}, "description": string|null,
 "paymentMethod": "cash"|"card"|"transfer"|null, "confidence": "high"|"medium"|"low"}
Pravidlá:
- "total" je celková suma na úhradu vrátane DPH. Čísla s desatinnou bodkou.
- IČO má 8 číslic, DIČ 10 číslic. "ekasaId" je UID/OKP dokladu z eKasy, ak je čitateľné.
- category: material=stavebný a spotrebný materiál, tools=náradie, fuel=PHM, transport=doprava/parkovné, phone=telefón/internet, rent=nájom, services=služby, insurance=poistenie, office=kancelária, other=iné.
- description: krátky popis nákupu (max 80 znakov).
- Ak niečo nie je čitateľné, daj null a zníž confidence. Nič si nevymýšľaj.`;
  const raw = await chat(
    [
      { role: 'system', content: system },
      { role: 'user', content: [{ type: 'text', text: 'Prečítaj tento doklad.' }, { type: 'image_url', image_url: { url: imageDataUrl } }] },
    ],
    env.ai.visionModels,
    2500,
  );
  const r = receiptSchema.parse(extractJson(raw));
  return {
    ...r,
    total: round2(r.total),
    vatAmount: r.vatAmount === undefined ? undefined : round2(r.vatAmount),
    supplierIco: r.supplierIco?.replace(/\D/g, '') || undefined,
    supplierDic: r.supplierDic?.replace(/\D/g, '') || undefined,
  };
}

export async function pingAi(): Promise<{ ok: boolean; model?: string; message: string }> {
  try {
    const out = await chat([{ role: 'user', content: 'Odpovedz jedným slovom: OK' }], env.ai.textModels, 20);
    return { ok: true, model: env.ai.textModels[0], message: out.slice(0, 50) };
  } catch (err) {
    return { ok: false, message: (err as Error).message };
  }
}
