import React from 'react';

export type BadgeKind =
  | 'Available'
  | 'Issued'
  | 'Overdue'
  | 'Returned'
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Active'
  | 'Disabled';

const STYLES: Record<BadgeKind, string> = {
  // Green = Available / Approved / Active
  Available:
    'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/30',
  Approved:
    'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/30',
  Active:
    'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/30',
  // Amber / Orange = Issued
  Issued:
    'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/30',
  // Red = Overdue / Rejected / Disabled
  Overdue:
    'bg-red-100 text-red-800 border-red-200 dark:bg-red-500/20 dark:text-red-200 dark:border-red-500/30',
  Rejected:
    'bg-rose-100 text-rose-800 border-rose-200 dark:bg-rose-500/20 dark:text-rose-200 dark:border-rose-500/30',
  Disabled:
    'bg-red-100 text-red-800 border-red-200 dark:bg-red-500/20 dark:text-red-200 dark:border-red-500/30',
  // Blue = Pending
  Pending:
    'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-500/20 dark:text-blue-200 dark:border-blue-500/30',
  // Purple = Returned
  Returned:
    'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-500/20 dark:text-purple-200 dark:border-purple-500/30',
};

interface StatusBadgeProps {
  status: BadgeKind;
  label?: string;
}

export function StatusBadge({ status, label }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-3 py-0.5 rounded-full border text-xs font-semibold whitespace-nowrap ${STYLES[status]}`}
    >
      {label ?? status}
    </span>
  );
}
