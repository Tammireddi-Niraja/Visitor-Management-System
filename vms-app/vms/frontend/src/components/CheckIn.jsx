import { useCallback, useEffect, useState } from 'react';
import { api, socket } from '../api';
import DigitalPass from './DigitalPass.jsx';

const empty = {
  visitorName: '',
  visitorPhone: '',
  visitorEmail: '',
  purpose: '',
  hostName: '',
  hostDepartment: '',
};

const input =
  'w-full rounded-xl border border-slate-700/80 bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 transition focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/20';

const STEPS = [
  ['1', 'Enter Details & Host', 'Type your contact info and the person you are visiting.'],
  ['2', 'Receive QR Pass', 'Get an instant pass while your host reviews the request.'],
  ['3', 'Scan at Security Gate', 'After approval, scan on entry and again on departure.'],
];

export default function CheckIn() {
  const [form, setForm] = useState(empty);
  const [hosts, setHosts] = useState([]);
  const [syncOnline, setSyncOnline] = useState(null);
  const [pass, setPass] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadHosts = useCallback(async () => {
    try {
      const { data } = await api.get('/api/hosts');
      setHosts(Array.isArray(data) ? data : []);
      setSyncOnline(socket.connected);
    } catch {
      setSyncOnline(false);
    }
  }, []);

  useEffect(() => {
    loadHosts();
    const onConnect = () => setSyncOnline(true);
    const onDisconnect = () => setSyncOnline(false);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, [loadHosts]);

  const set = (k) => (e) => setForm((prev) => ({ ...prev, [k]: e.target.value }));

  const onHostNameChange = (e) => {
    const value = e.target.value;
    const matched = hosts.find((h) => h.name.toLowerCase() === value.trim().toLowerCase());
    setForm((prev) => ({
      ...prev,
      hostName: value,
      hostDepartment: matched?.department && !prev.hostDepartment ? matched.department : prev.hostDepartment,
    }));
  };

  const pickHost = (h) => {
    setForm((prev) => ({
      ...prev,
      hostName: h.name,
      hostDepartment: h.department || '',
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const matched = hosts.find((h) => h.name.toLowerCase() === form.hostName.trim().toLowerCase());
    try {
      const { data } = await api.post('/api/visits/checkin', {
        visitorName: form.visitorName,
        visitorPhone: form.visitorPhone,
        visitorEmail: form.visitorEmail,
        purpose: form.purpose,
        hostId: matched?._id,
        hostName: form.hostName,
        hostDepartment: form.hostDepartment,
      });
      setPass(data);
      setForm(empty);
      loadHosts();
    } catch (err) {
      setError(err.response?.data?.message || 'Check-in failed. Please verify the backend is running.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative">
      {/* Subtle dark ambient background grid + glow accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(circle_at_top_right,rgba(6,182,212,0.12),transparent_42%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.10),transparent_42%),radial-gradient(circle_at_center,rgba(99,102,241,0.06),transparent_60%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[linear-gradient(to_right,rgba(148,163,184,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.04)_1px,transparent_1px)] bg-[size:36px_36px]"
      />

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Visitor Check-In Form Card */}
        <section className="rounded-2xl border border-slate-800/90 bg-slate-900/80 p-6 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-8 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            Visitor Check-In Kiosk
          </div>

          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white">
            Welcome. Let’s get you checked in.
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Enter your visitor details and type who you’re visiting to generate an instant digital QR pass.
          </p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Full Name *
              </label>
              <input
                required
                className={input}
                placeholder="e.g. Ananya Sharma"
                value={form.visitorName}
                onChange={set('visitorName')}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                  Phone Number *
                </label>
                <input
                  required
                  type="tel"
                  className={input}
                  placeholder="e.g. 9876543210"
                  value={form.visitorPhone}
                  onChange={set('visitorPhone')}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  className={input}
                  placeholder="you@example.com"
                  value={form.visitorEmail}
                  onChange={set('visitorEmail')}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Purpose of Visit *
              </label>
              <input
                required
                className={input}
                placeholder="e.g. Product Demo, Interview, Delivery"
                value={form.purpose}
                onChange={set('purpose')}
              />
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-cyan-300">
                    Who are you visiting? *
                  </label>
                  <input
                    required
                    list="host-suggestions"
                    className={input}
                    placeholder="Type host name…"
                    value={form.hostName}
                    onChange={onHostNameChange}
                  />
                  <datalist id="host-suggestions">
                    {hosts.map((h) => (
                      <option key={h._id} value={h.name}>
                        {h.department || 'Host'}
                      </option>
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                    Department / Role (Optional)
                  </label>
                  <input
                    className={input}
                    placeholder="e.g. Engineering, HR"
                    value={form.hostDepartment}
                    onChange={set('hostDepartment')}
                  />
                </div>
              </div>

              {hosts.length > 0 && (
                <div className="mt-3">
                  <p className="mb-1.5 text-[11px] text-slate-500">Quick fill (optional — or type any name above):</p>
                  <div className="flex flex-wrap gap-1.5">
                    {hosts.slice(0, 6).map((h) => {
                      const active = form.hostName.trim().toLowerCase() === h.name.toLowerCase();
                      return (
                        <button
                          key={h._id}
                          type="button"
                          onClick={() => pickHost(h)}
                          className={`rounded-lg border px-2.5 py-1 text-xs transition ${
                            active
                              ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                              : 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600 hover:text-white'
                          }`}
                        >
                          {h.name}{h.department ? ` · ${h.department}` : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {error && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300">
                {error}
              </p>
            )}

            <button
              disabled={busy}
              className="w-full rounded-xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-teal-500/20 transition hover:brightness-110 disabled:opacity-50"
            >
              {busy ? 'Generating Digital Pass…' : 'Check in & Generate Pass'}
            </button>
          </form>
        </section>

        {/* Right Column: Live Pass Preview, Check-In Guide & Gate Status */}
        <aside className="space-y-5 lg:col-span-5">
          {/* Live Pass Preview Card */}
          <div className="rounded-2xl border border-slate-800/90 bg-gradient-to-br from-slate-900/90 via-slate-900/70 to-indigo-950/40 p-6 shadow-xl shadow-black/30 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                Live Pass Preview
              </span>
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                Pending Approval Required
              </span>
            </div>

            <div className="mt-4 flex items-center gap-4 rounded-xl border border-slate-800 bg-slate-950/70 p-4">
              <div className="grid h-16 w-16 shrink-0 grid-cols-3 gap-1 rounded-lg border border-slate-700 bg-white/95 p-2">
                <span className="rounded-xs bg-slate-900" />
                <span className="rounded-xs bg-slate-300" />
                <span className="rounded-xs bg-slate-900" />
                <span className="rounded-xs bg-slate-300" />
                <span className="rounded-xs bg-slate-900" />
                <span className="rounded-xs bg-slate-300" />
                <span className="rounded-xs bg-slate-900" />
                <span className="rounded-xs bg-slate-900" />
                <span className="rounded-xs bg-teal-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold text-white">
                  {form.visitorName.trim() || 'Guest Visitor'}
                </p>
                <p className="truncate text-xs text-slate-400">
                  Visiting:{' '}
                  <span className="text-slate-200">
                    {form.hostName.trim() || 'Enter host name'}
                  </span>
                  {form.hostDepartment.trim() ? ` (${form.hostDepartment.trim()})` : ''}
                </p>
                <p className="mt-1 truncate text-xs text-slate-500">
                  Purpose: {form.purpose.trim() || 'Specify reason for visit'}
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs text-slate-400">
              Your high-contrast QR pass is issued immediately and becomes valid for entry after host approval.
            </p>
          </div>

          {/* How Check-In Works */}
          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-6 backdrop-blur-xl">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
              How Check-In Works
            </h2>
            <ol className="mt-4 space-y-3.5">
              {STEPS.map(([num, title, desc]) => (
                <li key={num} className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-cyan-500/40 bg-cyan-500/10 text-xs font-semibold text-cyan-300">
                    {num}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-slate-100">{title}</p>
                    <p className="text-xs text-slate-400">{desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {/* Gate Status & Quick Tips */}
          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5 backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Live System Status
              </span>
              {syncOnline === true && (
                <span className="inline-flex items-center gap-1.5 text-xs text-emerald-300">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  Connected
                </span>
              )}
              {syncOnline === false && (
                <button
                  type="button"
                  onClick={loadHosts}
                  className="text-xs text-amber-300 underline hover:text-amber-200"
                >
                  Offline · Retry
                </button>
              )}
            </div>
            <ul className="mt-3 space-y-1.5 text-xs text-slate-400">
              <li>• Keep your QR pass open or download the PNG for quick gate scanning.</li>
              <li>• New host names are saved automatically for future visits.</li>
            </ul>
          </div>
        </aside>
      </div>

      <DigitalPass pass={pass} onNewCheckIn={() => setPass(null)} />
    </div>
  );
}
