'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bus, Loader2, LogIn, ShieldCheck, Users } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getSupabaseEnv } from '@/lib/supabase/config';
import { useYatra } from '@/lib/store';
import { ROLE_META } from '@/lib/format';
import type { UserRole } from '@/types/yatra';

export default function LoginPage() {
  const router = useRouter();
  const { state, localLogin, refreshFromServer } = useYatra();
  const isConfigured = getSupabaseEnv().isConfigured;

  const [mode, setMode] = useState<'staff' | 'group'>('group');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('admin');

  // Group login state
  const [groupCode, setGroupCode] = useState(state.groups[0]?.groupCode || 'GRP-001');
  const [headPhone, setHeadPhone] = useState(state.groups[0]?.headPhone || '');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isConfigured) {
      const cleanEmail = email.trim() || `${role}@yatra.local`;
      const cleanName = name.trim() || ROLE_META[role].label;
      localLogin({ name: cleanName, email: cleanEmail, role, groupId: null });
      router.push('/');
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) {
        setError(authError.message);
      } else {
        await refreshFromServer();
        router.push('/');
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleGroupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const codeClean = groupCode.trim().toUpperCase();
    const phoneClean = headPhone.trim();

    const matched = state.groups.find(
      (g) => g.groupCode.toUpperCase() === codeClean && g.headPhone.trim() === phoneClean
    );
    if (!matched) {
      setError(
        'Group Code and Head Mobile Number do not match any registered group.'
      );
      return;
    }

    localLogin({
      name: `${matched.title || matched.headName} (${matched.headName})`,
      email: `${matched.groupCode.toLowerCase()}@group.yatra.local`,
      role: 'group_head',
      groupId: matched.id,
    });
    router.push('/');
  };

  const handleQuickDemoLogin = (demoRole: UserRole) => {
    const label =
      demoRole === 'admin'
        ? 'Demo Admin'
        : demoRole === 'coordinator'
          ? 'Bus Coordinator'
          : 'Accounts Officer';
    localLogin({
      name: label,
      email: `${demoRole}@yatra.local`,
      role: demoRole,
      groupId: null,
    });
    router.push('/');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50 px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-7 shadow-sm space-y-5">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-600 text-white shadow-sm mb-3">
            <Bus className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-stone-900">YatraManager Login</h1>
          <p className="text-xs text-stone-500 mt-1">
            Staff portal &amp; registered Group Head login
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('group');
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
              mode === 'group'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Group Head Login
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('staff');
              setError(null);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-colors ${
              mode === 'staff'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-500 hover:text-stone-800'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Staff Login
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {error}
          </div>
        )}

        {mode === 'group' ? (
          <form onSubmit={handleGroupSubmit} className="space-y-3">
            <div className="rounded-lg border border-purple-200 bg-purple-50 p-3 text-xs text-purple-900">
              Every registered group can sign in using its <strong>Group Code</strong> and{' '}
              <strong>Group Head Mobile Number</strong> to view bus berths, room details, and book pooja slots.
            </div>

            <label className="block text-xs">
              <span className="font-medium text-stone-600">Select Registered Group (Quick Fill)</span>
              <select
                value={groupCode}
                onChange={(e) => {
                  const code = e.target.value;
                  setGroupCode(code);
                  const found = state.groups.find((g) => g.groupCode === code);
                  if (found) setHeadPhone(found.headPhone);
                }}
                className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm"
              >
                {state.groups.slice(0, 50).map((g) => (
                  <option key={g.id} value={g.groupCode}>
                    {g.groupCode} — {g.title || g.headName} ({g.headName})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs">
                <span className="font-medium text-stone-600">Group Code *</span>
                <input
                  required
                  value={groupCode}
                  onChange={(e) => setGroupCode(e.target.value)}
                  placeholder="GRP-001"
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm font-mono uppercase"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-stone-600">Head Mobile *</span>
                <input
                  required
                  value={headPhone}
                  onChange={(e) => setHeadPhone(e.target.value)}
                  placeholder="9823011101"
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm font-mono"
                />
              </label>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-purple-700 py-2.5 text-sm font-semibold text-white hover:bg-purple-800"
            >
              <LogIn className="h-4 w-4" />
              Login as Group Head
            </button>
          </form>
        ) : (
          <form onSubmit={handleStaffSubmit} className="space-y-3">
            {!isConfigured && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <strong>Local Preview Mode:</strong> Enter name &amp; role below (or click a quick login button). Add Supabase keys in <code className="font-mono">.env.local</code> for live Auth.
              </div>
            )}

            {!isConfigured && (
              <label className="block text-xs">
                <span className="font-medium text-stone-600">Your Name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rajesh Kulkarni"
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </label>
            )}

            <label className="block text-xs">
              <span className="font-medium text-stone-600">
                Email {isConfigured ? '*' : '(optional in preview)'}
              </span>
              <input
                required={isConfigured}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@yatra.local"
                className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </label>

            {isConfigured ? (
              <label className="block text-xs">
                <span className="font-medium text-stone-600">Password *</span>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </label>
            ) : (
              <label className="block text-xs">
                <span className="font-medium text-stone-600">Select Staff Role</span>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="admin">Admin — Full Access</option>
                  <option value="coordinator">Bus / Room Coordinator</option>
                  <option value="accounts">Accounts — Payments &amp; Expenses</option>
                </select>
              </label>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-600 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              Login as Staff
            </button>

            {!isConfigured && (
              <div className="pt-3 border-t border-stone-100 space-y-2">
                <p className="text-center text-[11px] font-medium text-stone-500 uppercase tracking-wide">
                  Quick Demo Staff Login
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['admin', 'coordinator', 'accounts'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => handleQuickDemoLogin(r)}
                      className="rounded-lg border border-stone-200 bg-stone-50 px-2 py-2 text-[11px] font-semibold text-stone-800 hover:bg-amber-50 hover:border-amber-300 transition-colors capitalize"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
