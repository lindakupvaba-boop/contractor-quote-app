'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, FileText, Receipt, Download, Settings, Users, Megaphone, CreditCard, ShieldCheck,
} from 'lucide-react';
import { useI18n } from './i18n';

const ICONS = { LayoutDashboard, FileText, Receipt, Download, Settings, Users, Megaphone, CreditCard, ShieldCheck };
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; exact?: boolean; mobile?: boolean };

function useActive() {
  const path = usePathname();
  return (item: NavItem) => (item.exact ? path === item.href : path === item.href || path.startsWith(`${item.href}/`));
}

export function SideNav({ items }: { items: NavItem[] }) {
  const isActive = useActive();
  return (
    <nav className="nav" aria-label="Hlavná navigácia">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        return (
          <Link key={item.href} href={item.href} aria-current={isActive(item) ? 'page' : undefined} title={item.label}>
            <Icon aria-hidden />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav({ items }: { items: NavItem[] }) {
  const isActive = useActive();
  const { t } = useI18n();
  return (
    <nav className="bottomnav" aria-label={t.common.menu}>
      {items.filter((i) => i.mobile !== false).map((item) => {
        const Icon = ICONS[item.icon];
        return (
          <Link key={item.href} href={item.href} aria-current={isActive(item) ? 'page' : undefined}>
            <Icon aria-hidden />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
