'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  LayoutDashboard,
  Trophy,
  Users,
  UserCheck,
  CalendarDays,
  Radio,
  Video,
  BarChart3,
  CreditCard,
  Receipt,
  Bell,
  User,
  Settings,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Building2,
  SlidersHorizontal,
  ScrollText,
  ClipboardList,
} from 'lucide-react';
import { CricNexaLogo } from '@/components/brand/CricNexaLogo';
import { useAuth } from '@/components/auth/AuthProvider';
import { Badge, Button } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

// Operations sidebar strictly for Organizers / Scorers
const organizerSidebarItems = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/tournaments', label: 'Tournaments', icon: Trophy },
  { href: '/teams', label: 'Teams', icon: Users },
  { href: '/players', label: 'Players', icon: UserCheck },
  { href: '/scorers', label: 'Scorers', icon: ClipboardList },
  { href: '/matches', label: 'Matches', icon: CalendarDays },
  { href: '/matches?tab=live', label: 'Live Scoring', icon: Radio },
  { href: '/matches?tab=camera', label: 'Camera Studio', icon: Video },
  { href: '/statistics', label: 'Statistics', icon: BarChart3 },
  { href: '/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { href: '/billing', label: 'Billing', icon: Receipt },
  { href: '/notifications', label: 'Notifications', icon: Bell },
  { href: '/profile', label: 'Profile', icon: User },
  { href: '/settings', label: 'Settings', icon: Settings },
];

// Minimal sidebar strictly for assigned Match Scorers
const scorerSidebarItems = [
  { href: '/scorer', label: 'Assigned Matches', icon: Radio },
  { href: '/profile', label: 'Profile', icon: User },
];

// Business & Governance sidebar strictly for Super Admin (NO cricket ops!)
const superAdminSidebarItems = [
  { href: '/admin?tab=overview', label: 'Billing Overview', icon: LayoutDashboard, tab: 'overview' },
  { href: '/admin?tab=organizers', label: 'Organizers', icon: Building2, tab: 'organizers' },
  { href: '/admin?tab=subscriptions', label: 'Subscriptions', icon: CreditCard, tab: 'subscriptions' },
  { href: '/admin?tab=payments', label: 'Payments & Invoices', icon: Receipt, tab: 'payments' },
  { href: '/admin?tab=plans', label: 'Plan Configuration', icon: SlidersHorizontal, tab: 'plans' },
  { href: '/admin?tab=audit', label: 'Audit Logs', icon: ScrollText, tab: 'audit' },
  { href: '/admin?tab=settings', label: 'Platform Settings', icon: Settings, tab: 'settings' },
  { href: '/profile', label: 'Admin Profile', icon: User, tab: null },
];

function DashboardShellInner({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-crimson border-t-transparent" />
          <p className="text-sm font-medium text-charcoal-muted">Loading CricNexa Console...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white p-6">
        <div className="cn-card max-w-md w-full p-8 text-center">
          <CricNexaLogo className="justify-center mb-4" />
          <h2 className="text-xl font-bold text-burgundy">Sign in required</h2>
          <p className="text-sm text-charcoal-muted mt-2">
            Please log in with your account to access this console.
          </p>
          <div className="mt-6 flex gap-3 justify-center">
            <Link href="/login">
              <Button>Log in</Button>
            </Link>
            <Link href="/register">
              <Button variant="outline">Create account</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isSuperAdmin = user.role === 'SUPER_ADMIN';
  const isScorer = user.role === 'SCORER';
  const planCode = user.activeSubscription?.plan?.code || 'FREE';
  const currentTab = searchParams.get('tab') || 'overview';

  const SidebarContent = (
    <div className="flex flex-col h-full bg-burgundy text-cream">
      <div className="px-5 h-20 flex items-center justify-between border-b border-cream/10">
        <Link href={isSuperAdmin ? '/admin' : isScorer ? '/scorer' : '/'}>
          <CricNexaLogo variant="dark" size="sm" />
        </Link>
        <button className="lg:hidden text-cream/80 hover:text-cream" onClick={() => setMobileOpen(false)}>
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-4 pt-4 pb-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-cream/10 border border-rose/25 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-rose">
          <ShieldCheck className="h-3 w-3" />
          {isSuperAdmin ? 'Platform Super Admin' : isScorer ? 'Match Scorer' : 'Organizer Console'}
        </span>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-0.5">
        {isSuperAdmin
          ? superAdminSidebarItems.map((item) => {
              const active =
                item.tab !== null
                  ? pathname === '/admin' && currentTab === item.tab
                  : pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors',
                    active
                      ? 'bg-crimson text-cream shadow-sm'
                      : 'text-cream/75 hover:bg-cream/10 hover:text-cream',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })
          : (isScorer ? scorerSidebarItems : organizerSidebarItems).map((item) => {
              const baseHref = item.href.split('?')[0];
              const active = pathname === baseHref && !item.href.includes('?tab=');
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors',
                    active
                      ? 'bg-crimson text-cream shadow-sm'
                      : 'text-cream/75 hover:bg-cream/10 hover:text-cream',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
      </div>

      <div className="p-4 border-t border-cream/10 bg-burgundy-deep/60">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-cream truncate">{user.fullName}</p>
            <p className="text-[11px] text-rose/80 truncate">{user.role.replace('_', ' ')}</p>
          </div>
          {!isSuperAdmin && !isScorer && <Badge variant="rose" className="shrink-0">{planCode}</Badge>}
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-cream/15 py-2 text-xs font-semibold text-cream/85 hover:bg-cream/10 transition"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-white">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{SidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full shadow-elevated">{SidebarContent}</div>
          <div className="flex-1 bg-charcoal/50" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-20 bg-white/95 backdrop-blur border-b border-cream-border/70 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              className="lg:hidden p-2 -ml-2 rounded-xl text-burgundy hover:bg-cream-sand"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-burgundy truncate">{title}</h1>
              {subtitle && <p className="text-xs text-charcoal-muted truncate hidden sm:block">{subtitle}</p>}
            </div>
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}

export function DashboardShell(props: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <DashboardShellInner {...props} />
    </Suspense>
  );
}
