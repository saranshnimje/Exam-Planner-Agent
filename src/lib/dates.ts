const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function getTodayKey(): string {
  return toLocalDateKey(new Date());
}

export function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseLocalDateKey(key: string): Date {
  const parts = key.split("-").map(Number);
  const year = parts[0] || 2026;
  const month = (parts[1] || 1) - 1;
  const day = parts[2] || 1;
  return new Date(year, month, day, 12, 0, 0, 0);
}

export function addDays(key: string, delta: number): string {
  const d = parseLocalDateKey(key);
  d.setDate(d.getDate() + delta);
  return toLocalDateKey(d);
}

export function diffDays(fromKey: string, toKey: string): number {
  const a = parseLocalDateKey(fromKey);
  const b = parseLocalDateKey(toKey);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((b.getTime() - a.getTime()) / msPerDay);
}

export function formatDisplayDate(key: string): string {
  const d = parseLocalDateKey(key);
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function formatActivityTime(timestamp: number): string {
  const d = new Date(timestamp);
  const dateLabel = formatDisplayDate(toLocalDateKey(d));
  const hours = d.getHours();
  const minutes = pad2(d.getMinutes());
  const suffix = hours >= 12 ? "PM" : "AM";
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${dateLabel}, ${h12}:${minutes} ${suffix}`;
}
