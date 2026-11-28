import Link from 'next/link';
import type { SessionUser } from '@/lib/session';
import type { Dict } from '@/i18n/sk';
import { BottomNav, SideNav, type NavItem } from './nav';
import { LogoutButton, ThemeToggle } from './prefs';
import { Toaster } from './toaster';

export function clientNav(t: Dict): NavItem[] {
  return [
    { href: '/app', label: t.nav.dashboard, icon: 'LayoutDashboard', exact: true },
    { href: '/app/documents', label: t.nav.documents, icon: 'FileText' },
    { href: '/app/expenses', label: t.nav.expenses, icon: 'Receipt' },
    { href: '/app/exports', label: t.nav.exports, icon: 'Download' },
    { href: '/app/settings', label: t.nav.settings, icon: 'Settings' },
  ];
}

export function adminNav(t: Dict): NavItem[] {
  return [
    { href: '/admin', label: t.nav.dashboard, icon: 'LayoutDashboard', exact: true },
    { href: '/admin/clients', label: t.nav.clients, icon: 'Users' },
    { href: '/admin/leads', label: t.nav.leads, icon: 'Megaphone' },
    { href: '/admin/revenue', label: t.nav.revenue, icon: 'CreditCard' },
    { href: '/admin/audit', label: t.nav.audit, icon: 'ShieldCheck', mobile: false },
    { href: '/admin/settings', label: t.nav.settings, icon: 'Settings' },
  ];
}

export function AppShell({ user, t, area, children }: { user: SessionUser; t: Dict; area: 'client' | 'admin'; children: React.ReactNode }) {
  const items = area === 'admin' ? adminNav(t) : clientNav(t);
  const home = area === 'admin' ? '/admin' : '/app';
  const initial = (user.business?.name || user.name || user.email).trim().charAt(0).toUpperCase();
  return (
    <div className="shell">
      <aside className="sidebar">
        <Link href={home} className="brand">
          <span className="brand-mark" aria-hidden>{initial}</span>
          <span className="brand-text">
            {t.common.appName}
            {area === 'admin' && <span className="badge badge-accent" style={{ marginLeft: 8 }}>Admin</span>}
          </span>
        </Link>
        {area === 'admin' && <div className="nav-label">{t.nav.admin}</div>}
        <SideNav items={items} />
        <div className="sidebar-footer">
          <div className="user-meta">
            <div className="name">{user.business?.name || user.name}</div>
            <div className="email">{user.email}</div>
          </div>
          <div className="row" style={{ justifyContent: 'center' }}>
            <ThemeToggle />
            <LogoutButton />
          </div>
        </div>
      </aside>
      <div>
        <header className="topbar mobile-only">
          <Link href={home} className="brand">
            <span className="brand-mark" aria-hidden>{initial}</span>
            <span>{t.common.appName}</span>
            {area === 'admin' && <span className="badge badge-accent">Admin</span>}
          </Link>
          <span className="spacer" />
          <ThemeToggle />
          <LogoutButton compact />
        </header>
        <main className="main" id="obsah">{children}</main>
      </div>
      <BottomNav items={items} />
      <Toaster />
    </div>
  );
}
