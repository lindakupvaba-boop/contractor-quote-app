import Link from 'next/link';
import { FileText, Mic, ScanLine } from 'lucide-react';
import { getDict } from '@/i18n';
import { getSession } from '@/lib/session';
import { isConfigured } from '@/lib/env';
import { PublicHeader } from '@/components/public-header';
import { LeadForm } from '@/components/forms/lead-form';

export default async function Home() {
  const { t } = await getDict();
  const user = isConfigured() ? await getSession() : null;
  return (
    <div className="auth-wrap">
      <PublicHeader t={t} cta={!user} />
      <section className="hero">
        <div>
          <span className="badge badge-accent">{t.common.tagline}</span>
          <h1 style={{ marginTop: 16 }}>{t.landing.hero}</h1>
          <p className="lead">{t.landing.heroSub}</p>
          <div className="row" style={{ marginTop: 24 }}>
            {user ? (
              <Link href={user.isAdmin ? '/admin' : '/app'} className="btn btn-primary">{t.nav.dashboard}</Link>
            ) : (
              <>
                <a href="#kontakt" className="btn btn-primary">{t.landing.contactTitle.replace('?', '')}</a>
                <Link href="/login" className="btn">{t.landing.clientLogin}</Link>
              </>
            )}
          </div>
        </div>
        <div className="card" id="kontakt">
          <div className="card-header"><div><h2>{t.landing.contactTitle}</h2><p>{t.landing.contactSub}</p></div></div>
          <div className="card-body"><LeadForm /></div>
        </div>
      </section>
      <section className="features" aria-label="Funkcie">
        {[
          { icon: <Mic />, title: t.landing.f1, text: t.landing.f1d },
          { icon: <FileText />, title: t.landing.f2, text: t.landing.f2d },
          { icon: <ScanLine />, title: t.landing.f3, text: t.landing.f3d },
        ].map((f) => (
          <div className="card card-body" key={f.title}>
            <div className="feature-icon" aria-hidden>{f.icon}</div>
            <h3>{f.title}</h3>
            <p className="muted" style={{ marginTop: 6, fontSize: '0.9375rem' }}>{f.text}</p>
          </div>
        ))}
      </section>
      <footer className="footer">© {new Date().getFullYear()} {t.common.appName}</footer>
    </div>
  );
}
