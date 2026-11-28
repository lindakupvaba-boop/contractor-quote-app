import type { SessionUser } from '@/lib/session';
import type { Dict } from '@/i18n/sk';
import { LanguageSwitch, ThemeSwitch } from './prefs';
import { PasswordForm, TwoFactorSettings } from './forms/security-forms';

export function AppearanceCard({ t }: { t: Dict }) {
  return (
    <section className="card">
      <div className="card-header"><h2>{t.settings.appearance}</h2></div>
      <div className="card-body row" style={{ gap: 24 }}>
        <div className="stack-sm"><span className="label">{t.common.theme}</span><ThemeSwitch /></div>
        <div className="stack-sm"><span className="label">{t.common.language}</span><LanguageSwitch /></div>
      </div>
    </section>
  );
}

export function SecurityCard({ t, user }: { t: Dict; user: SessionUser }) {
  return (
    <section className="card">
      <div className="card-header"><h2>{t.settings.security}</h2></div>
      <div className="card-body stack">
        <TwoFactorSettings enabled={!!user.totp?.enabled} />
        <hr />
        <PasswordForm />
      </div>
    </section>
  );
}
