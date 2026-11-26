import { DEFAULT_LOAN_DAYS } from '../types/library';

/**
 * Validation constants synced verbatim with firebase-blueprint.json & firestore.rules.
 */
export const FIELD_LIMITS = {
  ID_MAX: 64,
  BOOK_TITLE_MAX: 200,
  BOOK_AUTHOR_MAX: 150,
  BOOK_PUBLISHER_MAX: 150,
  STUDENT_NAME_MAX: 120,
  DEPARTMENT_MAX: 80,
  EMAIL_MAX: 160,
  USER_NAME_MAX: 120,
  ACTION_MAX: 300,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Strips control characters and collapses extraneous whitespace. */
export function sanitizeText(value: string, maxLength: number): string {
  return value
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeId(value: string): string {
  return value.trim().toUpperCase().slice(0, FIELD_LIMITS.ID_MAX);
}

export function normalizeEmail(email: string): string {
  return sanitizeText(email, FIELD_LIMITS.EMAIL_MAX).toLowerCase();
}

/** Deterministic Firestore document ID for roleAssignments keyed by email. */
export function toEmailKey(email: string): string {
  return normalizeEmail(email).replace(/[^a-z0-9]/g, '_');
}

export function isValidId(id: string): boolean {
  return id.length >= 1 && id.length <= FIELD_LIMITS.ID_MAX && ID_PATTERN.test(id);
}

export function isValidEmail(email: string): boolean {
  const norm = normalizeEmail(email);
  return norm.length >= 3 && norm.length <= FIELD_LIMITS.EMAIL_MAX && EMAIL_PATTERN.test(norm);
}

export function isValidDateString(dateStr: string): boolean {
  return dateStr.length === 10 && DATE_PATTERN.test(dateStr);
}

/** Returns today's date as YYYY-MM-DD in local time. */
export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Adds days to a YYYY-MM-DD date string and returns YYYY-MM-DD. */
export function addDaysISO(baseDateISO: string, days: number = DEFAULT_LOAN_DAYS): string {
  const [y, m, d] = baseDateISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
}

/** Returns true when an active Issued transaction is past its Due_Date. */
export function isOverdue(dueDateISO: string, status: 'Issued' | 'Returned'): boolean {
  if (status !== 'Issued' || !isValidDateString(dueDateISO)) {
    return false;
  }
  return dueDateISO < getTodayISO();
}

/** Calculates positive overdue days (0 if not overdue). */
export function getOverdueDays(dueDateISO: string, status: 'Issued' | 'Returned'): number {
  if (!isOverdue(dueDateISO, status)) return 0;
  const [dy, dm, dd] = dueDateISO.split('-').map(Number);
  const [ty, tm, td] = getTodayISO().split('-').map(Number);
  const dueMs = Date.UTC(dy, dm - 1, dd);
  const todayMs = Date.UTC(ty, tm - 1, td);
  return Math.max(0, Math.round((todayMs - dueMs) / (1000 * 60 * 60 * 24)));
}

/** Formats YYYY-MM-DD cleanly for display (e.g., 25 Nov 2026). */
export function formatDisplayDate(iso: string): string {
  if (!iso || !isValidDateString(iso)) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** Generates a readable unique Transaction ID (e.g., TXN-20261125-4829). */
export function generateTransactionId(): string {
  const dateCompact = getTodayISO().replace(/-/g, '');
  const rand = Math.floor(1000 + Math.random() * 9000);
  const suffix = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `TXN-${dateCompact}-${rand}${suffix}`;
}
