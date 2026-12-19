'use client';

import { useState } from 'react';
import { CheckCircle2, Database, RotateCcw, ShieldCheck, Users } from 'lucide-react';
import { useYatra } from '@/lib/store';
import { ROLE_META } from '@/lib/format';
import type { UserRole } from '@/types/yatra';

export default function SettingsPage() {
  const {
    state,
    supabaseConfigured,
    updateTrip,
    generateScaleSample,
    resetDemoData,
    setActiveRole,
  } = useYatra();

  const [tripName, setTripName] = useState(state.trip.name);
  const [destination, setDestination] = useState(state.trip.destination);
  const [fee, setFee] = useState(String(state.trip.defaultFeePerPerson));
  const [msg, setMsg] = useState<string | null>(null);

  const notify = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(null), 4000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-bold text-stone-900">Settings &amp; Supabase Setup</h2>
        <p className="text-sm text-stone-600">
          Configure trip details, preview multi-user roles, stress-test 5,000+ registrations, and connect Supabase PostgreSQL.
        </p>
      </div>

      {msg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{msg}</span>
        </div>
      )}

      {/* Trip Settings */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateTrip({
            name: tripName.trim() || state.trip.name,
            destination: destination.trim() || state.trip.destination,
            defaultFeePerPerson: Math.max(0, Number(fee) || 0),
          });
          notify('Trip settings saved.');
        }}
        className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4"
      >
        <h3 className="text-base font-bold text-stone-900">Active Yatra Details</h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block text-xs sm:col-span-2">
            <span className="font-medium text-stone-600">Yatra Name</span>
            <input
              value={tripName}
              onChange={(e) => setTripName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs">
            <span className="font-medium text-stone-600">Default Fee / Person (₹)</span>
            <input
              type="number"
              min={0}
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
            />
          </label>
        </div>
        <label className="block text-xs">
          <span className="font-medium text-stone-600">Destinations</span>
          <input
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-200 px-3 py-2 text-sm"
          />
        </label>
        <div className="flex justify-end">
          <button
            type="submit"
            className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
          >
            Save Trip Settings
          </button>
        </div>
      </form>

      {/* Multi-user Roles Matrix */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-amber-600" />
          <h3 className="text-base font-bold text-stone-900">Multi-User Roles (RLS Enforced in Supabase)</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(Object.keys(ROLE_META) as UserRole[]).map((role) => {
            const active = state.activeRole === role;
            return (
              <button
                key={role}
                type="button"
                onClick={() => {
                  setActiveRole(role);
                  notify(`Switched preview role to ${ROLE_META[role].label}`);
                }}
                className={`text-left rounded-xl border p-4 transition-all ${
                  active
                    ? 'border-amber-500 bg-amber-50 ring-1 ring-amber-300'
                    : 'border-stone-200 hover:bg-stone-50'
                }`}
              >
                <p className="text-sm font-bold text-stone-900">{ROLE_META[role].label}</p>
                <p className="text-xs text-stone-600 mt-1">{ROLE_META[role].description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Supabase Setup Checklist */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-teal-600" />
            <h3 className="text-base font-bold text-stone-900">Supabase PostgreSQL Connection</h3>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              supabaseConfigured
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-900'
            }`}
          >
            {supabaseConfigured ? 'Configured' : 'Local Preview Mode'}
          </span>
        </div>

        <ol className="list-decimal list-inside space-y-1.5 text-xs text-stone-700 leading-relaxed">
          <li>Create a Supabase project and open the <strong>SQL Editor</strong>.</li>
          <li>
            Run <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono">supabase/schema.sql</code> to create all 10 tables, 5,000+ row indexes, RLS policies, views, and the atomic <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono">assign_or_swap_seat</code> RPC.
          </li>
          <li>
            Copy <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono">.env.example</code> to <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono">.env.local</code> and add <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>.
          </li>
          <li>
            Assign user roles securely in <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono">raw_app_meta_data</code> (e.g. <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono">{`{"role":"admin"}`}</code>, <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono">coordinator</code>, or <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono">accounts</code>).
          </li>
        </ol>
      </div>

      {/* Scale Testing & Reset */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-blue-600" />
          <h3 className="text-base font-bold text-stone-900">Scale Test &amp; Demo Data</h3>
        </div>
        <p className="text-xs text-stone-600">
          Currently loaded: <strong>{state.groups.length.toLocaleString('en-IN')} groups</strong> and{' '}
          <strong>{state.pilgrims.length.toLocaleString('en-IN')} pilgrims</strong>.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              generateScaleSample(200);
              notify('Added 200 simulated families (~1,100 pilgrims) for performance testing.');
            }}
            className="rounded-lg border border-blue-300 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-900 hover:bg-blue-100"
          >
            + Add 200 Groups (~1,100 Pilgrims)
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirm('Reset all local demo data back to the initial 48 pilgrims?')) {
                resetDemoData();
                notify('Demo data reset.');
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Data
          </button>
        </div>
      </div>
    </div>
  );
}
