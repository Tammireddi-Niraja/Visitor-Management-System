import { fmt } from '../api';

export default function DigitalPass({ pass, onNewCheckIn }) {
  if (!pass) return null;

  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="digital-pass-title"
        className="my-auto w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl shadow-black/60 sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className="inline-flex rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
              Pass issued
            </span>
            <h2 id="digital-pass-title" className="mt-2 text-xl font-semibold text-white">Digital visitor pass</h2>
          </div>
          <span className="shrink-0 rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300 ring-1 ring-amber-500/30">
            {pass.status}
          </span>
        </div>

        <div className="mt-5 grid gap-5 rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:grid-cols-[180px_1fr] sm:items-center">
          <img
            src={pass.qrCodeData}
            alt={`QR pass for ${pass.visitorName}`}
            className="mx-auto w-44 rounded-xl bg-white p-2 shadow-lg shadow-black/30 sm:w-full"
          />
          <div className="min-w-0">
            <p className="text-lg font-semibold text-white">{pass.visitorName}</p>
            <p className="mt-1 text-sm text-slate-300">
              Host: {pass.hostId?.name || '—'}
              {pass.hostId?.department ? ` · ${pass.hostId.department}` : ''}
            </p>
            <p className="mt-2 text-sm text-slate-400">{pass.purpose}</p>
            <p className="mt-2 text-xs text-slate-500">Issued {fmt(pass.checkInTime)}</p>
            <p className="mt-3 break-all font-mono text-[11px] text-slate-500">Pass ID: {pass._id}</p>
          </div>
        </div>

        <p className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2.5 text-xs leading-relaxed text-amber-200">
          This pass is Pending. Your host must approve it before security can check you in.
        </p>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <a
            href={pass.qrCodeData}
            download={`visitor-pass-${pass._id}.png`}
            className="rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-3 text-center text-sm font-semibold text-slate-950 transition hover:brightness-110"
          >
            Download Pass (PNG)
          </a>
          <button
            type="button"
            onClick={onNewCheckIn}
            className="rounded-xl border border-slate-600 px-4 py-3 text-sm font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800"
          >
            New Check-In
          </button>
        </div>
      </section>
    </div>
  );
}
