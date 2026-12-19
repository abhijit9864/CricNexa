'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { CricNexaLogo } from '@/components/brand/CricNexaLogo';
import { Button } from '@/components/ui/primitives';
import { useAuth } from '@/components/auth/AuthProvider';

const navLinks = [
  { href: '/#live-matches', label: 'Live Matches' },
  { href: '/#tournaments', label: 'Tournaments' },
  { href: '/#features', label: 'Features' },
  { href: '/#streaming', label: 'Camera Studio' },
  { href: '/#pricing', label: 'Pricing' },
  { href: '/#faq', label: 'FAQ' },
];

export function PublicNavbar() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-cream-border bg-cream/95 backdrop-blur-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="shrink-0">
          <CricNexaLogo size="md" />
        </Link>

        <nav className="hidden lg:flex items-center gap-6">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-charcoal-muted hover:text-crimson transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden sm:flex items-center gap-2.5">
          {user ? (
            <Link href={user.role === 'SUPER_ADMIN' ? '/admin' : '/dashboard'}>
              <Button variant="secondary" size="sm">
                Open Dashboard
              </Button>
            </Link>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Log in
                </Button>
              </Link>
              <Link href="/register">
                <Button variant="primary" size="sm">
                  Get Started
                </Button>
              </Link>
            </>
          )}
        </div>

        <button
          className="lg:hidden p-2 rounded-xl text-burgundy hover:bg-cream-sand"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle navigation"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="lg:hidden border-t border-cream-border bg-cream-card px-4 py-4 space-y-3">
          {navLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="block py-1.5 text-sm font-medium text-charcoal hover:text-crimson"
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-3 border-t border-cream-border flex gap-2">
            {user ? (
              <Link href="/dashboard" className="w-full" onClick={() => setOpen(false)}>
                <Button variant="secondary" className="w-full">
                  Dashboard
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login" className="flex-1" onClick={() => setOpen(false)}>
                  <Button variant="outline" className="w-full">
                    Log in
                  </Button>
                </Link>
                <Link href="/register" className="flex-1" onClick={() => setOpen(false)}>
                  <Button variant="primary" className="w-full">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="bg-burgundy text-cream border-t border-burgundy-light">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-1">
            <CricNexaLogo variant="dark" size="md" mode="wordmark" showTagline />
            <p className="text-sm text-cream/75 mt-4 leading-relaxed">
              Local Cricket Management &amp; Broadcasting Platform built for India&apos;s grassroots clubs, academies, and tournament organizers.
            </p>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-rose mb-4">Platform</h4>
            <ul className="space-y-2.5 text-sm text-cream/80">
              <li><Link href="/tournaments" className="hover:text-cream">Tournaments</Link></li>
              <li><Link href="/matches" className="hover:text-cream">Live Scoring</Link></li>
              <li><Link href="/subscriptions" className="hover:text-cream">Pricing &amp; Plans</Link></li>
              <li><Link href="/dashboard" className="hover:text-cream">Organizer Console</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-rose mb-4">Support</h4>
            <ul className="space-y-2.5 text-sm text-cream/80">
              <li><Link href="/#faq" className="hover:text-cream">FAQ</Link></li>
              <li><a href="mailto:support@cricnexa.in" className="hover:text-cream">support@cricnexa.in</a></li>
              <li><Link href="/register" className="hover:text-cream">Register Your Club</Link></li>
              <li><Link href="/login" className="hover:text-cream">Scorer Login</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-rose mb-4">Legal</h4>
            <ul className="space-y-2.5 text-sm text-cream/80">
              <li><span className="text-cream/70">Terms of Service</span></li>
              <li><span className="text-cream/70">Privacy Policy</span></li>
              <li><span className="text-cream/70">Refund &amp; Billing Policy</span></li>
              <li><span className="text-cream/70">Stream Safety Guidelines</span></li>
            </ul>
          </div>
        </div>
        <div className="mt-12 pt-6 border-t border-cream/15 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-cream/65">
          <p>© {new Date().getFullYear()} CricNexa. All rights reserved.</p>
          <p>Made for Local Cricket across India · Burgundy + Cream Official Edition</p>
        </div>
      </div>
    </footer>
  );
}
