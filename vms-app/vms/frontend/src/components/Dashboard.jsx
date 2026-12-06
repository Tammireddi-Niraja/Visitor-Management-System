import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, socket, fmt, STATUS_STYLES } from '../api';

const FILTERS = ['All', 'Pending', 'Approved', 'Rejected', 'Checked-In', 'Checked-Out'];
const KPI_STYLES = {
  'Total visits': 'text-cyan-300',
  Pending: 'text-amber-300',
  Approved: 'text-sky-300',
  'Checked-In Inside': 'text-emerald-300',
  'Checked-Out': 'text-slate-300',
};

export default function Dashboard() {
  const [visits, setVisits] = useState([]);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(socket.connected);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  const loadVisits = useCallback(async () => {
    try {
      const { data } = await api.get('/api/visits');
      setVisits((current) => {
        const merged = new Map(data.map((visit) => [visit._id, visit]));
        current.forEach((visit) => merged.set(visit._id, visit));
        return [...merged.values()].sort((a, b) => new Date(b.checkInTime) - new Date(a.checkInTime));
      });
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load visitor records. Check the backend connection.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVisits();
    const onNew = (visit) => setVisits((current) => (
      current.some((item) => item._id === visit._id) ? current : [visit, ...current]
    ));
    const onUpdate = (visit) => setVisits((current) => current.map((item) => (
      item._id === visit._id ? visit : item
    )));
    const onDelete = ({ _id }) => setVisits((current) => current.filter((item) => item._id !== _id));
    const onConnect = () => setOnline(true);
    const onDisconnect = () => setOnline(false);

    socket.on('visit_created', onNew);
    socket.on('new_visitor', onNew);
    socket.on('status_updated', onUpdate);
    socket.on('visit_deleted', onDelete);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    return () => {
      socket.off('visit_created', onNew);
      socket.off('new_visitor', onNew);
      socket.off('status_updated', onUpdate);
      socket.off('visit_deleted', onDelete);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, [loadVisits]);

  const updateStatus = async (id, status) => {
    setBusyId(id);
    setError('');
    try {
      const { data } = await api.patch(`/api/visits/${id}/status`, { status });
      setVisits((current) => current.map((visit) => visit._id === id ? data : visit));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update visitor status.');
    } finally {
      setBusyId('');
    }
  };

  const deleteVisit = async (visit) => {
    if (!window.confirm(`Delete the visit record for ${visit.visitorName}?`)) return;
    setBusyId(visit._id);
    setError('');
    try {
      await api.delete(`/api/visits/${visit._id}`);
      setVisits((current) => current.filter((item) => item._id !== visit._id));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete this visit.');
    } finally {
      setBusyId('');
    }
  };

  const stats = useMemo(() => ({
    'Total visits': visits.length,
    Pending: visits.filter((visit) => visit.status === 'Pending').length,
    Approved: visits.filter((visit) => visit.status === 'Approved').length,
    'Checked-In Inside': visits.filter((visit) => visit.status === 'Checked-In').length,
    'Checked-Out': visits.filter((visit) => visit.status === 'Checked-Out').length,
  }), [visits]);

  const rows = visits.filter((visit) => {
    const term = q.trim().toLowerCase();
    const matchesText = !term || [
      visit.visitorName,
      visit.visitorPhone,
      visit.visitorEmail,
      visit.hostId?.name,
      visit.hostId?.department,
      visit.purpose,
    ].some((value) => value?.toLowerCase().includes(term));
    return matchesText && (filter === 'All' || visit.status === filter);
  });

  const Button = ({ onClick, color, children, disabled }) => (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-wait disabled:opacity-50 ${color}`}
    >
      {children}
    </button>
  );

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-cyan-950/30 p-5 shadow-xl shadow-black/20 sm:flex-row sm:items-end sm:justify-between sm:p-7">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-300">Front desk / live operations</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">Visitor dashboard</h1>
          <p className="mt-1 text-sm text-slate-400">Manage approvals, arrivals, and departures in real time.</p>
        </div>
        <div className={`inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-xs ${online ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-amber-500/30 bg-amber-500/10 text-amber-200'}`}>
          <span className={`h-2 w-2 rounded-full ${online ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          {online ? 'Live updates connected' : 'Reconnecting to live updates'}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {Object.entries(stats).map(([label, count]) => (
          <article key={label} className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-lg shadow-black/10">
            <p className="text-xs font-medium text-slate-400">{label}</p>
            <p className={`mt-2 text-3xl font-semibold tabular-nums ${KPI_STYLES[label]}`}>{count}</p>
            <div className="mt-3 h-1 overflow-hidden rounded-full bg-slate-800">
              <div className={`h-full w-2/3 rounded-full ${label === 'Pending' ? 'bg-amber-400/70' : label === 'Checked-In Inside' ? 'bg-emerald-400/70' : 'bg-cyan-400/70'}`} />
            </div>
          </article>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 shadow-xl shadow-black/20">
        <div className="flex flex-col gap-4 border-b border-slate-800 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 className="text-lg font-semibold text-white">Visitor activity</h2>
            <p className="mt-0.5 text-xs text-slate-500">{rows.length} {rows.length === 1 ? 'record' : 'records'} shown · Updates live</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative">
              <span className="sr-only">Search visitors</span>
              <input
                value={q}
                onChange={(event) => setQ(event.target.value)}
                placeholder="Search visitor, host, phone…"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-cyan-400 sm:w-64"
              />
            </label>
            <label>
              <span className="sr-only">Filter by status</span>
              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-2.5 text-sm text-slate-200 outline-none focus:border-cyan-400 sm:w-40"
              >
                {FILTERS.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
          </div>
        </div>

        {error && (
          <div role="alert" className="m-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-slate-950/50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                {['Visitor', 'Host & purpose', 'Status', 'Check-in', 'Check-out', 'Actions'].map((heading) => (
                  <th key={heading} className="px-5 py-3 font-semibold">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {rows.map((visit) => (
                <tr key={visit._id} className="transition hover:bg-slate-800/25">
                  <td className="px-5 py-4">
                    <p className="font-semibold text-slate-100">{visit.visitorName}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{visit.visitorPhone}</p>
                  </td>
                  <td className="max-w-64 px-5 py-4">
                    <p className="truncate text-slate-200">{visit.hostId?.name || '—'}{visit.hostId?.department ? ` · ${visit.hostId.department}` : ''}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">{visit.purpose}</p>
                  </td>
                  <td className="px-5 py-4">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${STATUS_STYLES[visit.status] || 'bg-slate-500/15 text-slate-300 ring-slate-500/30'}`}>
                      {visit.status}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-400">{fmt(visit.checkInTime)}</td>
                  <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-400">{fmt(visit.checkOutTime)}</td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-1.5">
                      {visit.status === 'Pending' && <>
                        <Button disabled={busyId === visit._id} color="bg-sky-500/15 text-sky-200 hover:bg-sky-500/25" onClick={() => updateStatus(visit._id, 'Approved')}>Approve</Button>
                        <Button disabled={busyId === visit._id} color="bg-rose-500/15 text-rose-200 hover:bg-rose-500/25" onClick={() => updateStatus(visit._id, 'Rejected')}>Reject</Button>
                      </>}
                      {visit.status === 'Approved' && (
                        <Button disabled={busyId === visit._id} color="bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25" onClick={() => updateStatus(visit._id, 'Checked-In')}>Check-In</Button>
                      )}
                      {visit.status === 'Checked-In' && (
                        <Button disabled={busyId === visit._id} color="bg-slate-700 text-slate-200 hover:bg-slate-600" onClick={() => updateStatus(visit._id, 'Checked-Out')}>Check-Out</Button>
                      )}
                      <Button disabled={busyId === visit._id} color="bg-rose-950/60 text-rose-300 hover:bg-rose-900/70" onClick={() => deleteVisit(visit)}>Delete</Button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-5 py-14 text-center">
                    <p className="text-base font-medium text-slate-300">{visits.length ? 'No matching visitor records' : 'No visits yet'}</p>
                    <p className="mt-1 text-sm text-slate-500">{visits.length ? 'Try another search or status filter.' : 'New check-ins will appear here as soon as they are submitted.'}</p>
                  </td>
                </tr>
              )}
              {loading && (
                <tr><td colSpan="6" className="px-5 py-14 text-center text-sm text-slate-400">Loading visitor records…</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
