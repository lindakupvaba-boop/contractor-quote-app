'use client';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { LogOut, Moon, Sun } from 'lucide-react';
import { api } from './client-utils';
import { useI18n } from './i18n';

export function ThemeToggle({ className = 'btn btn-ghost btn-icon' }: { className?: string }) {
  const { t } = useI18n();
  const toggle = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    api('/api/account/preferences', 'POST', { theme: next }).catch(() => undefined);
  };
  return (
    <button type="button" className={className} onClick={toggle} aria-label={`${t.common.theme}: ${t.common.light} / ${t.common.dark}`} title={t.common.theme}>
      <Sun className="theme-sun" aria-hidden />
      <Moon className="theme-moon" aria-hidden />
    </button>
  );
}

export function LanguageSwitch() {
  const { locale } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  const set = (l: 'sk' | 'cs') =>
    start(async () => {
      await api('/api/account/preferences', 'POST', { locale: l }).catch(() => undefined);
      router.refresh();
    });
  return (
    <div className="segmented" role="group" aria-label="Jazyk / Jazyk">
      <button type="button" aria-pressed={locale === 'sk'} onClick={() => set('sk')} disabled={pending}>SK</button>
      <button type="button" aria-pressed={locale === 'cs'} onClick={() => set('cs')} disabled={pending}>CZ</button>
    </div>
  );
}

export function ThemeSwitch() {
  const { t } = useI18n();
  const set = (theme: 'light' | 'dark') => {
    document.documentElement.dataset.theme = theme;
    api('/api/account/preferences', 'POST', { theme }).catch(() => undefined);
    window.dispatchEvent(new Event('app:theme'));
  };
  return (
    <div className="segmented" role="group" aria-label={t.common.theme}>
      <button type="button" data-theme-btn="light" onClick={() => set('light')}>{t.common.light}</button>
      <button type="button" data-theme-btn="dark" onClick={() => set('dark')}>{t.common.dark}</button>
    </div>
  );
}

export function LogoutButton({ compact }: { compact?: boolean }) {
  const { t } = useI18n();
  const logout = async () => {
    await api('/api/auth/logout', 'POST').catch(() => undefined);
    window.location.href = '/login';
  };
  return (
    <button type="button" className={compact ? 'btn btn-ghost btn-icon' : 'btn btn-ghost'} onClick={logout} title={t.common.logout} aria-label={t.common.logout}>
      <LogOut aria-hidden />
      {!compact && <span className="logout-text">{t.common.logout}</span>}
    </button>
  );
}
