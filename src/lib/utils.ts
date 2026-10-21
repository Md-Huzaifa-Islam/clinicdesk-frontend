import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

const dateFmt = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export const formatDate = (d: string | Date) => dateFmt.format(new Date(d));
export const formatDateTime = (d: string | Date) => dateTimeFmt.format(new Date(d));

/** Formats a calendar date (YYYY-MM-DD) without timezone shifting. */
export function formatDay(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return dateFmt.format(new Date(y!, m! - 1, d!));
}

export const formatMoney = (cents: number) =>
  new Intl.NumberFormat('en', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(cents / 100);

/** Clinic time zone (the API's policies default). Visit times are always shown in it. */
export const CLINIC_TZ = 'America/New_York';

const clinicDateTime = new Intl.DateTimeFormat('en-US', { timeZone: CLINIC_TZ, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const clinicTime = new Intl.DateTimeFormat('en-US', { timeZone: CLINIC_TZ, hour: 'numeric', minute: '2-digit' });
const clinicDay = new Intl.DateTimeFormat('en-US', { timeZone: CLINIC_TZ, weekday: 'long', month: 'long', day: 'numeric' });
const clinicShortDay = new Intl.DateTimeFormat('en-US', { timeZone: CLINIC_TZ, month: 'short', day: 'numeric', year: 'numeric' });

export const fmtDateTime = (d: string | Date) => clinicDateTime.format(new Date(d));
export const fmtTime = (d: string | Date) => clinicTime.format(new Date(d));
export const fmtDay = (d: string | Date) => clinicDay.format(new Date(d));
export const fmtDate = (d: string | Date) => clinicShortDay.format(new Date(d));

export function fmtBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function age(dob: string, now = new Date()) {
  const [y, m, d] = dob.split('-').map(Number);
  let a = now.getFullYear() - y!;
  if (now.getMonth() + 1 < m! || (now.getMonth() + 1 === m && now.getDate() < d!)) a--;
  return a;
}

export function relative(d: string | Date, now = Date.now()) {
  const diff = Math.round((new Date(d).getTime() - now) / 60_000);
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (abs < 60) return rtf.format(diff, 'minute');
  if (abs < 60 * 24) return rtf.format(Math.round(diff / 60), 'hour');
  return rtf.format(Math.round(diff / 1440), 'day');
}
