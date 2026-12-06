import { Route, Routes } from 'react-router-dom';
import CheckIn from './components/CheckIn.jsx';
import Dashboard from './components/Dashboard.jsx';
import Navbar from './components/Navbar.jsx';
import Scanner from './components/Scanner.jsx';

export default function App() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(ellipse_at_15%_0%,rgba(8,145,178,0.12),transparent_38%),radial-gradient(ellipse_at_90%_15%,rgba(16,185,129,0.08),transparent_32%)]" />
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <Routes>
          <Route path="/" element={<CheckIn />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/scanner" element={<Scanner />} />
        </Routes>
      </main>
      <footer className="mx-auto mt-8 flex max-w-7xl flex-col gap-1 border-t border-slate-800/70 px-4 py-5 text-[11px] text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <span>Gatehouse · Visitor management</span>
        <span>Secure entry starts with an approved pass.</span>
      </footer>
    </div>
  );
}
