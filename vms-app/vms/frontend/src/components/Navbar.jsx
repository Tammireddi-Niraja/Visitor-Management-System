import { NavLink } from 'react-router-dom';

const link = ({ isActive }) =>
  `rounded-lg px-2 py-2 text-xs font-medium transition sm:px-3 sm:text-sm ${
    isActive ? 'bg-cyan-400/10 text-cyan-200 ring-1 ring-cyan-400/20' : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
  }`;

export default function Navbar() {
  return (
    <header className="sticky top-0 z-10 border-b border-slate-800/80 bg-[#070b14]/85 backdrop-blur-xl">
      <nav className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-cyan-400/25 bg-gradient-to-br from-cyan-400/15 to-emerald-400/10 text-cyan-200 shadow-lg shadow-cyan-950/30">
            <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
              <path d="M4 20V8l8-5 8 5v12M8 20v-7h8v7M2 20h20" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="hidden min-w-0 min-[390px]:block">
            <span className="block truncate text-sm font-semibold tracking-wide text-white">Gatehouse</span>
            <span className="hidden text-[10px] uppercase tracking-[0.16em] text-slate-500 sm:block">Visitor operations</span>
          </div>
        </div>
        <div className="flex gap-1 rounded-xl border border-slate-800 bg-slate-900/70 p-1">
          <NavLink to="/" end className={link}>Check in</NavLink>
          <NavLink to="/dashboard" className={link}>Dashboard</NavLink>
          <NavLink to="/scanner" className={link}>Scanner</NavLink>
        </div>
      </nav>
    </header>
  );
}
