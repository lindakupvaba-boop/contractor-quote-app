import Link from 'next/link';
import type { Dict } from '@/i18n/sk';
import { LanguageSwitch, ThemeToggle } from './prefs';

export function PublicHeader({ t, cta = true }: { t: Dict; cta?: boolean }) {
  return (
    <header className="public-header">
      <Link href="/" className="brand">
        <span className="brand-mark" aria-hidden>Ú</span>
        <span>{t.common.appName}</span>
      </Link>
      <span className="spacer" />
      <LanguageSwitch />
      <ThemeToggle />
      {cta && <Link href="/login" className="btn btn-sm">{t.landing.clientLogin}</Link>}
    </header>
  );
}
