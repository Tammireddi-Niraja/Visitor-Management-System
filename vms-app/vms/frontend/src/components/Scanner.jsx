import { useCallback, useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { api, fmt, STATUS_STYLES } from '../api';

const COOLDOWN_MS = 3000;

function extractVisitId(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return '';
  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      return String(parsed?.visitId ?? parsed?.id ?? parsed?._id ?? '').trim();
    } catch {
      return text;
    }
  }
  return text;
}

export default function Scanner() {
  const [result, setResult] = useState(null);
  const [camError, setCamError] = useState('');
  const [coolingDown, setCoolingDown] = useState(false);
  const [activity, setActivity] = useState([]);
  const lockedRef = useRef(false);
  const timerRef = useRef(null);
  const fileInputRef = useRef(null);

  const addActivity = useCallback((entry) => {
    setActivity((current) => [{ ...entry, time: new Date().toISOString() }, ...current].slice(0, 6));
  }, []);

  const scheduleUnlock = useCallback(() => {
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      lockedRef.current = false;
      setCoolingDown(false);
      timerRef.current = null;
    }, COOLDOWN_MS);
  }, []);

  const verifyPass = useCallback(async (decodedText, alreadyLocked = false) => {
    if (lockedRef.current && !alreadyLocked) return;
    lockedRef.current = true;
    setCoolingDown(true);
    try {
      const visitId = extractVisitId(decodedText);
      if (!visitId) {
        const message = 'Invalid QR Pass';
        setResult({ ok: false, blocked: true, msg: message });
        addActivity({ ok: false, msg: message });
        return;
      }

      const { data } = await api.post('/api/visits/scan', { visitId });
      const msg = data.message || `${data.status}: ${data.visitorName}`;
      setResult({ ok: true, name: data.visitorName, status: data.status, msg });
      addActivity({ ok: true, name: data.visitorName, status: data.status, msg });
    } catch (err) {
      const msg = err.response?.data?.message || 'Unable to verify QR pass. Check backend connection.';
      const blocked = err.response?.status === 403 || err.response?.status === 409;
      setResult({ ok: false, blocked, msg });
      addActivity({ ok: false, msg });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
      scheduleUnlock();
    }
  }, [addActivity, scheduleUnlock]);

  useEffect(() => {
    const scanner = new Html5Qrcode('reader');
    let disposed = false;

    scanner.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 250, height: 250 } },
      (text) => verifyPass(text),
      () => {},
    ).then(() => {
      if (disposed && scanner.isScanning) return scanner.stop();
    }).then(() => {
      if (disposed) scanner.clear();
    }).catch(() => {
      if (!disposed) {
        setCamError('Camera unavailable. Allow camera access and use HTTPS or localhost, or upload a QR pass image instead.');
      }
    });

    return () => {
      disposed = true;
      clearTimeout(timerRef.current);
      const stop = scanner.isScanning ? scanner.stop() : Promise.resolve();
      stop.then(() => scanner.clear()).catch(() => {});
    };
  }, [verifyPass]);

  const scanFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (lockedRef.current) {
      event.target.value = '';
      return;
    }
    lockedRef.current = true;
    setCoolingDown(true);
    let fileScanner;
    try {
      fileScanner = new Html5Qrcode('reader-file');
      const decoded = await fileScanner.scanFile(file, false);
      await verifyPass(decoded, true);
    } catch {
      const msg = 'Could not read a QR code from that image.';
      setResult({ ok: false, blocked: false, msg });
      addActivity({ ok: false, msg });
    } finally {
      try { fileScanner?.clear(); } catch {}
      if (fileInputRef.current) fileInputRef.current.value = '';
      scheduleUnlock();
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/25 p-5 shadow-xl shadow-black/20 sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">Security / gate terminal</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">Pass scanner</h1>
        <p className="mt-1 text-sm text-slate-400">Scan an approved visitor pass at entry and scan again at departure.</p>
      </section>

      <div className="grid gap-5 lg:grid-cols-5">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-xl shadow-black/20 sm:p-5 lg:col-span-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-white">Live camera</h2>
              <p className="mt-0.5 text-xs text-slate-500">Center the QR code in the frame</p>
            </div>
            <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">AUTO SCAN</span>
          </div>

          <div id="reader" className="mt-4 min-h-56 overflow-hidden rounded-xl border border-slate-700 bg-slate-950" />
          <div id="reader-file" className="hidden" aria-hidden="true" />

          {camError && (
            <p role="status" className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-3 text-sm text-amber-200">
              {camError}
            </p>
          )}

          {coolingDown && (
            <p className="mt-3 text-xs text-slate-400">Scan received · duplicate scan protection active for 3 seconds.</p>
          )}

          {result && (
            <div role={result.ok ? 'status' : 'alert'} className={`mt-4 rounded-xl border p-4 ${
              result.ok
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
                : result.blocked
                  ? 'border-rose-400/60 bg-rose-500/20 text-rose-100 shadow-lg shadow-rose-950/30'
                  : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
            }`}>
              <p className="text-xs font-bold uppercase tracking-wider">{result.ok ? 'Access updated' : result.blocked ? 'Access denied' : 'Scan error'}</p>
              {result.name && <p className="mt-1 text-lg font-semibold">{result.name}</p>}
              <p className="mt-1 text-sm">{result.msg}</p>
              {result.status && (
                <span className={`mt-3 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${STATUS_STYLES[result.status]}`}>
                  {result.status}
                </span>
              )}
            </div>
          )}
        </section>

        <aside className="space-y-5 lg:col-span-2">
          <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg shadow-black/15">
            <div>
              <h2 className="font-semibold text-white">Scan from an image</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">Use a saved PNG or a clear photo of the visitor’s QR pass.</p>
            </div>
            <label className={`mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-4 text-sm font-medium transition ${
              coolingDown
                ? 'cursor-not-allowed border-slate-700 text-slate-500'
                : 'border-cyan-500/40 bg-cyan-500/5 text-cyan-200 hover:border-cyan-400 hover:bg-cyan-500/10'
            }`}>
              <span aria-hidden="true">＋</span>
              {coolingDown ? 'Ready to scan again shortly…' : 'Upload QR Pass Image'}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={scanFile}
                disabled={coolingDown}
                className="sr-only"
              />
            </label>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg shadow-black/15">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-white">Gate rules</h2>
              <span className="text-[10px] font-semibold tracking-wider text-slate-500">ACCESS CHECK</span>
            </div>
            <ul className="mt-4 space-y-3">
              {[
                ['Approved', 'Entry check-in is allowed', 'text-sky-300'],
                ['Pending', 'Wait for host approval', 'text-amber-300'],
                ['Rejected', 'Do not allow entry', 'text-rose-300'],
                ['Checked-In', 'A new scan checks out', 'text-emerald-300'],
              ].map(([status, message, color]) => (
                <li key={status} className="flex items-center justify-between gap-3 border-b border-slate-800/80 pb-2.5 last:border-0 last:pb-0">
                  <span className={`text-xs font-semibold ${color}`}>{status}</span>
                  <span className="text-right text-xs text-slate-400">{message}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-lg shadow-black/15">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-white">Recent scans</h2>
              <span className="text-xs text-slate-500">{activity.length} / 6</span>
            </div>
            {activity.length ? (
              <ul className="mt-3 divide-y divide-slate-800/80">
                {activity.map((entry, index) => (
                  <li key={`${entry.time}-${index}`} className="flex items-start gap-2.5 py-2.5 first:pt-1">
                    <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${entry.ok ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-slate-200">{entry.name || entry.msg}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">{entry.status || fmt(entry.time)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 rounded-lg bg-slate-950/60 px-3 py-4 text-center text-xs text-slate-500">Scans will appear here during this session.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
