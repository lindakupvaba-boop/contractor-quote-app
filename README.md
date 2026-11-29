# Moja účtovníčka – klientsky portál

Webová aplikácia pre účtovníčku a jej klientov (remeselníci a živnostníci, **neplatitelia DPH**).
Zjednodušuje bežnú administratívu klientov a dáva účtovníčke všetky podklady na jednom mieste.

| Kto | Čo môže robiť |
| --- | --- |
| **Klient** (`/app`) | cenové ponuky s AI pomocníkom (aj diktovaním), faktúry s číselným radom, PDF s QR kódom PAY by square, e-faktúra XML (UBL / Peppol), nahrávanie bločkov z fotky (AI vyplní údaje), import prijatých e-faktúr XML, exporty CSV / XML / PDF, sledovanie hranice registrácie DPH |
| **Admin** (`/admin`) | správa klientov (pozvánky, deaktivácia, reset 2FA, poznámky), náhľad do dokladov klienta (len čítanie), hromadné exporty za všetkých klientov, záujemcovia z webu s UTM zdrojmi, Stripe tržby / MRR, bezpečnostný log, stav systému a test AI |

Rozhranie je **slovensky a česky** a má **svetlý a tmavý** vzhľad. Je optimalizované pre mobil (spodná navigácia), tablet (úzky bočný panel) aj desktop.

## Architektúra

- **Next.js 16** (App Router, TypeScript), server-side rendering, žiadne dáta v prehliadači okrem session cookie.
- **Firebase**: Authentication (heslá), Firestore (dáta), Storage (nahrané doklady). Všetok prístup ide **cez server** (Admin SDK). Pravidlá Firestore a Storage zakazujú akýkoľvek priamy prístup z prehliadača (`firestore.rules`, `storage.rules`).
- **AI**: ak je nastavený `GEMINI_API_KEY` (Google AI Studio), použije sa automaticky najnovší model **Gemini Flash**. Alternatívne bezplatné modely **Qwen** cez OpenRouter (`AI_API_KEY`) alebo vlastný server s Ollama/Qwen (`AI_BASE_URL`).
- **PDF** sa generuje na serveri (pdf-lib, font Inter s plnou diakritikou), nie screenshotom stránky.

```
src/
  app/            stránky (/, /login, /app/*, /admin/*) a API (/api/*)
  components/     UI komponenty
  i18n/           preklady sk / cs
  lib/            logika: session, bezpečnosť, UBL, PDF, CSV, AI, Firestore
tests/            unit testy (vitest)
```

## Minimálne nastavenie (ak už máte Render + Firebase + Stripe)

Aplikácia sa snaží použiť to, čo už na Renderi máte, bez premenovania:

| Čo | Akceptované názvy |
| --- | --- |
| Servisný účet Firebase | `FIREBASE_PROJECT_ID` + `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`, alebo celý JSON v `FIREBASE_SERVICE_ACCOUNT` / `GOOGLE_APPLICATION_CREDENTIALS_JSON` (aj base64), alebo **Secret File** v Renderi (`/etc/secrets/*.json`) |
| Web API Key | `FIREBASE_WEB_API_KEY`, `FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_API_KEY`, `VITE_FIREBASE_API_KEY` |
| Storage bucket | `FIREBASE_STORAGE_BUCKET` / `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, inak sa zistí automaticky |
| AI | `GEMINI_API_KEY` (Google AI Studio) alebo `AI_API_KEY` / `OPENROUTER_API_KEY` |
| Stripe | `STRIPE_SECRET_KEY`, `STRIPE_API_KEY`, `STRIPE_SECRET` |
| Tajný kľúč aplikácie | `APP_SECRET`, inak sa bezpečne odvodí zo servisného účtu |
| **Admin** | `ADMIN_EMAILS` (alebo `ADMIN_EMAIL`) – jediná premenná, ktorú treba pridať |

Čo chýba, ukáže stránka `/login` (resp. `/setup`). Pri prvom prihlásení admina príde jednorazovo e-mail na overenie adresy.

> **Ochrana údajov:** pri bezplatnej úrovni Google AI Studio môže Google podľa svojich podmienok použiť zaslané údaje na zlepšovanie služieb. Pri fotkách dokladov klientov zvážte platenú úroveň (Cloud Billing na projekte), kde sa údaje takto nepoužívajú.

## Nasadenie (Render)

1. **Firebase** (https://console.firebase.google.com)
   - Vytvorte projekt, zapnite **Authentication → Email/Password**, **Firestore** (región `eur3` alebo `europe-west`) a **Storage**.
   - Nasaďte pravidlá: `firebase deploy --only firestore:rules,firestore:indexes,storage` (alebo ich skopírujte v konzole).
   - *Project settings → Service accounts → Generate new private key* → z JSON súboru vezmite `project_id`, `client_email`, `private_key`.
   - *Project settings → General → Web API Key*.
   - *Authentication → Users → Add user*: vytvorte **svoj admin účet** (e-mail + silné heslo).
   - Odporúčané: *Authentication → Settings → Password policy* (min. 10 znakov) a *Templates* – slovenský text e-mailu na obnovu hesla (slúži aj ako pozvánka pre klientov).
2. **AI** – kľúč z **Google AI Studio** (`GEMINI_API_KEY`, https://aistudio.google.com/apikey) alebo z **OpenRouter** (`AI_API_KEY`, bezplatné modely Qwen). Aplikácia má vlastný denný limit na klienta (`AI_DAILY_LIMIT`).
3. **Render** – v existujúcej službe (alebo cez *Blueprint* zo súboru `render.yaml`) nastavte:
   - Build: `npm ci && npm run build`, Start: `npm start`, Node 22
   - Premenné prostredia podľa `.env.example` (`FIREBASE_*`, `APP_SECRET`, `ADMIN_EMAILS`, `APP_URL`, `AI_API_KEY`, voliteľne `STRIPE_SECRET_KEY`).
   - Kým chýbajú povinné premenné, aplikácia zobrazí stránku **/setup** so zoznamom toho, čo chýba (hodnoty nikdy nezobrazuje).
4. Prihláste sa na `/login` e-mailom z `ADMIN_EMAILS` → otvorí sa administrácia. **Hneď si zapnite 2FA** (Nastavenia).
5. Klientov pridávate v *Administrácia → Klienti*. Klient dostane e-mail na nastavenie hesla.

> Aplikácia beží aj na Verceli bez úprav (API trasy s AI majú `maxDuration = 60`).

### Stripe (voliteľné)
Vytvorte **obmedzený kľúč** (Developers → API keys → Restricted key) len s právom **Read** pre *Charges* a *Subscriptions*. Admin potom vidí tržby za 30 dní, MRR, počet predplatných a posledné platby.

### Marketing
Formulár na úvodnej stránke ukladá záujemcov aj s parametrami `utm_source`, `utm_medium`, `utm_campaign` a odkazujúcou stránkou. V administrácii je prehľad podľa zdroja a konverzie na klienta. Odkazy v kampaniach preto používajte napr. ako `https://vasa-domena.sk/?utm_source=facebook&utm_campaign=jar2027`.

## Bezpečnosť

- Session v **httpOnly, Secure, SameSite** cookie (Firebase session cookie, 5 dní), pri každej požiadavke overená vrátane odvolania.
- **2FA (TOTP)** pre adminov aj klientov, tajomstvo šifrované AES-256-GCM.
- Prihlásenie a obnova hesla idú cez server: **rate limiting** podľa IP aj e-mailu, audit každého pokusu, odpoveď na obnovu hesla neprezrádza, či účet existuje.
- Admin musí mať rolu v databáze **a zároveň** e-mail v `ADMIN_EMAILS`.
- Klient vidí len svoje dáta; admin číta dáta klientov len cez explicitné `?uid=` na čítacích trasách.
- **CSRF** ochrana (kontrola Origin / Sec-Fetch-Site), **CSP s nonce**, HSTS, X-Frame-Options, nosniff.
- Nahrávané súbory sa overujú podľa skutočného obsahu (magic bytes), max. 10 MB, XML bez DTD/entít (ochrana pred XXE). Súbory sa servírujú len prihlásenému vlastníkovi alebo adminovi.
- CSV exporty sú chránené proti „CSV injection“.
- Pôvodný Gemini kľúč v URL a falošný limit „3 ponuky zadarmo“ v localStorage boli odstránené.

## Legislatíva – čo aplikácia predpokladá

Overené z verejných zdrojov k 28. 11. 2026. Oficiálne weby (financnasprava.sk, slov-lex.sk) sa pri vývoji nedali priamo otvoriť, preto je pri každom bode uvedené, nakoľko je overený. **Pred ostrou prevádzkou prosím skontrolujte.**

| Téma | Ako to aplikácia rieši | Stav overenia |
| --- | --- | --- |
| Náležitosti faktúry neplatiteľa (§ 10 zák. č. 431/2002 Z. z., § 3a Obchodného zákonníka) | číslo, dodávateľ a odberateľ s adresou a IČO, zápis v registri, dátum vyhotovenia a dodania, splatnosť, položky s množstvom a cenou, suma, text „Dodávateľ nie je platiteľom DPH“ | overené cez sekundárne zdroje a FAQ FS |
| Číselný rad | súvislý rad za klienta a rok (`2027/0001`), vystavený doklad sa nedá zmazať, len stornovať | podľa § 10 – formát je na rozhodnutí účtovnej jednotky |
| eFaktúra od 1. 1. 2027 (novela zákona o DPH č. 385/2025 Z. z.) | **neplatitelia DPH nemusia e-faktúry vystavovať, ale musia ich vedieť prijímať**. Aplikácia vie prijaté XML nahrať a načítať. Vystavené faktúry vie exportovať ako UBL 2.1 / Peppol BIS Billing 3.0 (kategória DPH `O`, `VATEX-EU-O`, adresa Peppol `0245:DIČ`). Odosielanie cez sieť Peppol zabezpečuje certifikovaný poskytovateľ (tzv. digitálny poštár), nie táto aplikácia | povinnosti overené z viacerých zdrojov; prípadné slovenské národné pravidlá nad Peppol BIS (SK CIUS) **neboli potvrdené** – XML odporúčam pred prvým odoslaním overiť validátorom poskytovateľa |
| Archivácia e-faktúr | prijaté XML sa ukladá v pôvodnom formáte (10 rokov) | sekundárny zdroj |
| Registrácia DPH | upozornenie pri obrate 50 000 € (od 1. 1. nasl. roka) a 62 500 € (okamžite), žiadosť do 5 pracovných dní | text § 4 zák. 222/2004 v znení od 2025 |

## Lokálny vývoj

```bash
npm ci
cp .env.example .env.local   # doplňte hodnoty, alebo použite Firebase emulátory
npm run dev
npm test        # unit testy (TOTP, UBL, CSV, IBAN, PAY by square…)
npm run lint    # kontrola typov
```

Pre emulátory (`firebase emulators:start --only auth,firestore,storage`) nastavte `FIREBASE_*_EMULATOR_HOST` premenné z `.env.example`.
