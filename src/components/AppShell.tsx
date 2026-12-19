'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Bus,
  Database,
  Flame,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useYatra } from '@/lib/store';
import { ROLE_META } from '@/lib/format';
import type { UserRole } from '@/types/yatra';

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'coordinator', 'accounts', 'group_head'] },
  { href: '/groups', label: 'Groups & Pilgrims', icon: Users, roles: ['admin', 'coordinator', 'accounts', 'group_head'] },
  { href: '/buses', label: 'Bus Seat Map', icon: Bus, roles: ['admin', 'coordinator'] },
  { href: '/rooms', label: 'Dharmashala & Rooms', icon: Building2, roles: ['admin', 'coordinator'] },
  { href: '/pooja', label: 'Pooja Slots', icon: Flame, roles: ['admin', 'coordinator', 'accounts', 'group_head'] },
  { href: '/finance', label: 'Payments & Expenses', icon: Wallet, roles: ['admin', 'accounts'] },
  { href: '/settings', label: 'Settings & Setup', icon: Settings, roles: ['admin', 'coordinator', 'accounts'] },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    state,
    hydrated,
    syncMode,
    isAuthenticated,
    userName,
    userEmail,
    syncBusy,
    syncError,
    clearSyncError,
    refreshFromServer,
    signOut,
    setActiveRole,
  } = useYatra();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (hydrated && !isAuthenticated && pathname !== '/login') {
      router.replace('/login');
    }
  }, [hydrated, isAuthenticated, pathname, router]);

  if (pathname === '/login') {
    return <>{children}</>;
  }

  const visibleNav = NAV_ITEMS.filter((item) =>
    (item.roles as readonly string[]).includes(state.activeRole)
  );

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-stone-200">
      <div className="flex items-center gap-3 px-5 py-5 border-b border-stone-100">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-600 text-white shadow-sm">
          <Bus className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-stone-900 leading-tight truncate">YatraManager</p>
          <p className="text-xs text-stone-500 truncate">{state.trip.destination}</p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-amber-50 text-amber-900 border border-amber-200'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-amber-600' : 'text-stone-400'}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-stone-100 p-4 space-y-3">
        {syncMode === 'local' && isAuthenticated && (
          <div>
            <label className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-stone-500 mb-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
              Active Role Preview
            </label>
            <select
              value={state.activeRole}
              onChange={(e) => setActiveRole(e.target.value as UserRole)}
              className="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-2 text-xs font-medium text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="admin">Admin (Full Access)</option>
              <option value="coordinator">Coordinator (Buses & Rooms)</option>
              <option value="accounts">Accounts (Payments & Expenses)</option>
            </select>
          </div>
        )}

        {isAuthenticated ? (
          <div className="space-y-2 rounded-lg border border-stone-200 bg-stone-50 p-2.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-stone-900 truncate">
                {userName || ROLE_META[state.activeRole].label}
              </p>
              <p className="text-[11px] text-stone-500 truncate">{userEmail || 'Signed in'}</p>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        ) : (
          <Link
            href="/login"
            onClick={() => setMobileOpen(false)}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700"
          >
            <LogIn className="h-3.5 w-3.5" />
            Login
          </Link>
        )}

        <div
          className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] leading-snug ${
            syncMode === 'supabase'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <Database className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          <span>
            {syncMode === 'supabase'
              ? 'Live Supabase PostgreSQL connected'
              : 'Local Preview Mode — connect Supabase in Settings for multi-user DB'}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-stone-50">
      {/* Desktop sidebar */}
      <aside className="no-print hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-stone-900/40"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[85vw] h-full shadow-xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-stone-200 bg-white/95 backdrop-blur px-4 sm:px-6 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-stone-600 hover:bg-stone-100"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-semibold text-stone-900 truncate">
                {state.trip.name}
              </h1>
              <p className="text-xs text-stone-500 truncate">
                {state.groups.length.toLocaleString('en-IN')} groups •{' '}
                {state.pilgrims.length.toLocaleString('en-IN')} pilgrims •{' '}
                {state.buses.length} buses
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {syncBusy && (
              <span className="inline-flex items-center gap-1 text-xs text-stone-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-600" />
                Syncing
              </span>
            )}
            {syncMode === 'supabase' && (
              <button
                type="button"
                onClick={refreshFromServer}
                title="Refresh from Supabase"
                className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            )}
            <span
              className={`hidden sm:inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${ROLE_META[state.activeRole].badge}`}
            >
              {ROLE_META[state.activeRole].label}
            </span>
            {isAuthenticated ? (
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors"
                title="Logout"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Login</span>
              </Link>
            )}
          </div>
        </header>

        {syncError && (
          <div className="no-print mx-4 sm:mx-6 mt-4 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
              <span>{syncError}</span>
            </div>
            <button
              type="button"
              onClick={clearSyncError}
              className="font-bold text-rose-700 hover:text-rose-950"
            >
              ✕
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto print-full">
          {children}
        </main>
      </div>
    </div>
  );
}
