import type { ElapsedTimeParts } from '../types';

export const DEFAULT_SEPARATION_DAYS = 120;

export function getDefaultStartDate(): Date {
  const now = new Date();
  return new Date(now.getTime() - DEFAULT_SEPARATION_DAYS * 24 * 60 * 60 * 1000);
}

export function calculateElapsedParts(startDate: Date, nowDate: Date = new Date()): ElapsedTimeParts {
  const diffMs = nowDate.getTime() - startDate.getTime();
  if (diffMs < 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isFuture: true };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { days, hours, minutes, seconds, isFuture: false };
}

export function padTwoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

export function toLocalDateTimeInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = padTwoDigits(date.getMonth() + 1);
  const day = padTwoDigits(date.getDate());
  const hours = padTwoDigits(date.getHours());
  const minutes = padTwoDigits(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function formatReadableDate(dateStr: string): string {
  if (!dateStr) return '';
  const parsed = new Date(`${dateStr}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parsed);
}
