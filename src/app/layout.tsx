import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import { getDict } from '@/i18n';
import { I18nProvider } from '@/components/i18n';
import { getSession } from '@/lib/session';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Moja účtovníčka', template: '%s · Moja účtovníčka' },
  description: 'Klientsky portál pre remeselníkov a živnostníkov: faktúry, cenové ponuky, doklady z fotky a e-faktúry.',
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f7f5' },
    { media: '(prefers-color-scheme: dark)', color: '#121414' },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await headers(); // dynamic rendering → fresh CSP nonce per request
  const user = await getSession();
  const { locale, t } = await getDict(user?.locale);
  const cookieTheme = (await cookies()).get('theme')?.value;
  const theme = user?.theme ?? (cookieTheme === 'dark' ? 'dark' : 'light');
  return (
    <html lang={locale} data-theme={theme}>
      <body>
        <I18nProvider locale={locale} dict={t}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
