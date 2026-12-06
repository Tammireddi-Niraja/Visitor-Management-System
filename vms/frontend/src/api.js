import axios from 'axios';
import { io } from 'socket.io-client';

const URL = import.meta.env.VITE_API_URL || '';
export const api = axios.create({ baseURL: URL });
export const socket = io(URL || window.location.origin, { autoConnect: true });

export const STATUS_STYLES = {
  Pending: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
  Approved: 'bg-sky-500/15 text-sky-300 ring-sky-500/30',
  Rejected: 'bg-rose-500/15 text-rose-300 ring-rose-500/30',
  'Checked-In': 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
  'Checked-Out': 'bg-slate-500/15 text-slate-300 ring-slate-500/30',
};
export const fmt = (d) =>
  d ? new Date(d).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : '—';
