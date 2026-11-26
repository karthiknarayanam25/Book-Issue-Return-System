import { AppRoute } from '../types/library';

export interface ModuleTheme {
  label: string;
  title: string;
  subtitle: string;
  heroGradient: string;
  sidebarActive: string;
  sidebarIconBg: string;
  buttonGradient: string;
  tableHeader: string;
  rowHover: string;
  accentText: string;
  focusRing: string;
}

/**
 * Distinct per-module vibrant color identities:
 * - Dashboard: Indigo -> Purple -> Pink
 * - Books: Blue
 * - Members/Students: Green
 * - Issue: Orange
 * - Requests: Orange/Amber
 * - Return: Purple
 * - Reports: Teal
 * - Search: Pink
 * - Users/Admin: Red
 */
export const MODULE_THEMES: Record<AppRoute, ModuleTheme> = {
  dashboard: {
    label: 'Dashboard',
    title: 'Library Dashboard',
    subtitle: 'Live overview of catalog health, circulation activity, and overdue loans',
    heroGradient: 'from-indigo-600 via-purple-600 to-pink-500',
    sidebarActive: 'bg-white/20 text-white shadow-md ring-1 ring-white/30',
    sidebarIconBg: 'bg-indigo-400/30 text-white',
    buttonGradient: 'from-indigo-600 via-purple-600 to-pink-500 hover:from-indigo-700 hover:via-purple-700 hover:to-pink-600',
    tableHeader: 'bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 text-white',
    rowHover: 'hover:bg-indigo-50/70 dark:hover:bg-indigo-950/40',
    accentText: 'text-indigo-600 dark:text-indigo-400',
    focusRing: 'focus:border-indigo-500 focus:ring-indigo-500/20',
  },
  search: {
    label: 'Search Catalog',
    title: 'Search Library Catalog',
    subtitle: 'Instant live search by title, author, or Book ID with real-time availability',
    heroGradient: 'from-pink-600 via-rose-500 to-fuchsia-600',
    sidebarActive: 'bg-pink-500/90 text-white shadow-md shadow-pink-900/30',
    sidebarIconBg: 'bg-pink-400/30 text-pink-100',
    buttonGradient: 'from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700',
    tableHeader: 'bg-gradient-to-r from-pink-600 to-rose-500 text-white',
    rowHover: 'hover:bg-pink-50/70 dark:hover:bg-pink-950/35',
    accentText: 'text-pink-600 dark:text-pink-400',
    focusRing: 'focus:border-pink-500 focus:ring-pink-500/20',
  },
  books: {
    label: 'Books',
    title: 'Book Management',
    subtitle: 'Add, update, and organize CSE textbooks with unique Book IDs',
    heroGradient: 'from-blue-600 via-indigo-600 to-sky-500',
    sidebarActive: 'bg-blue-500/90 text-white shadow-md shadow-blue-900/30',
    sidebarIconBg: 'bg-blue-400/30 text-blue-100',
    buttonGradient: 'from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700',
    tableHeader: 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white',
    rowHover: 'hover:bg-blue-50/70 dark:hover:bg-blue-950/35',
    accentText: 'text-blue-600 dark:text-blue-400',
    focusRing: 'focus:border-blue-500 focus:ring-blue-500/20',
  },
  members: {
    label: 'Students',
    title: 'Student Members',
    subtitle: 'Register university students, manage departments, and link accounts',
    heroGradient: 'from-emerald-600 via-green-600 to-teal-500',
    sidebarActive: 'bg-emerald-500/90 text-white shadow-md shadow-emerald-900/30',
    sidebarIconBg: 'bg-emerald-400/30 text-emerald-100',
    buttonGradient: 'from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700',
    tableHeader: 'bg-gradient-to-r from-emerald-600 to-green-600 text-white',
    rowHover: 'hover:bg-emerald-50/70 dark:hover:bg-emerald-950/35',
    accentText: 'text-emerald-600 dark:text-emerald-400',
    focusRing: 'focus:border-emerald-500 focus:ring-emerald-500/20',
  },
  issue: {
    label: 'Issue Book',
    title: 'Issue Book',
    subtitle: 'Check live availability and issue 14-day loans atomically',
    heroGradient: 'from-orange-500 via-amber-500 to-rose-500',
    sidebarActive: 'bg-orange-500/90 text-white shadow-md shadow-orange-900/30',
    sidebarIconBg: 'bg-orange-400/30 text-orange-100',
    buttonGradient: 'from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700',
    tableHeader: 'bg-gradient-to-r from-orange-500 to-amber-500 text-white',
    rowHover: 'hover:bg-orange-50/70 dark:hover:bg-orange-950/35',
    accentText: 'text-orange-600 dark:text-orange-400',
    focusRing: 'focus:border-orange-500 focus:ring-orange-500/20',
  },
  requests: {
    label: 'Requests',
    title: 'Borrow Requests',
    subtitle: 'Approve student requests to atomically check out books or decline requests',
    heroGradient: 'from-amber-500 via-orange-500 to-pink-500',
    sidebarActive: 'bg-amber-500/90 text-white shadow-md shadow-amber-900/30',
    sidebarIconBg: 'bg-amber-400/30 text-amber-100',
    buttonGradient: 'from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700',
    tableHeader: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white',
    rowHover: 'hover:bg-amber-50/70 dark:hover:bg-amber-950/35',
    accentText: 'text-amber-600 dark:text-amber-400',
    focusRing: 'focus:border-amber-500 focus:ring-amber-500/20',
  },
  return: {
    label: 'Return Book',
    title: 'Return Book',
    subtitle: 'Process active loans, track overdue days, and return books to the shelves',
    heroGradient: 'from-purple-600 via-violet-600 to-fuchsia-600',
    sidebarActive: 'bg-purple-500/90 text-white shadow-md shadow-purple-900/30',
    sidebarIconBg: 'bg-purple-400/30 text-purple-100',
    buttonGradient: 'from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700',
    tableHeader: 'bg-gradient-to-r from-purple-600 to-violet-600 text-white',
    rowHover: 'hover:bg-purple-50/70 dark:hover:bg-purple-950/35',
    accentText: 'text-purple-600 dark:text-purple-400',
    focusRing: 'focus:border-purple-500 focus:ring-purple-500/20',
  },
  reports: {
    label: 'Reports',
    title: 'Transaction Reports',
    subtitle: 'Filter circulation history, export CSV spreadsheets, and print formatted reports',
    heroGradient: 'from-teal-600 via-cyan-600 to-emerald-500',
    sidebarActive: 'bg-teal-500/90 text-white shadow-md shadow-teal-900/30',
    sidebarIconBg: 'bg-teal-400/30 text-teal-100',
    buttonGradient: 'from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700',
    tableHeader: 'bg-gradient-to-r from-teal-600 to-cyan-600 text-white',
    rowHover: 'hover:bg-teal-50/70 dark:hover:bg-teal-950/35',
    accentText: 'text-teal-600 dark:text-teal-400',
    focusRing: 'focus:border-teal-500 focus:ring-teal-500/20',
  },
  users: {
    label: 'Users & Admin',
    title: 'Users & Activity Log',
    subtitle: 'Assign librarian roles by email, manage access control, and review audit logs',
    heroGradient: 'from-red-600 via-rose-600 to-pink-600',
    sidebarActive: 'bg-red-500/90 text-white shadow-md shadow-red-900/30',
    sidebarIconBg: 'bg-red-400/30 text-red-100',
    buttonGradient: 'from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700',
    tableHeader: 'bg-gradient-to-r from-red-600 to-rose-600 text-white',
    rowHover: 'hover:bg-red-50/70 dark:hover:bg-red-950/35',
    accentText: 'text-red-600 dark:text-red-400',
    focusRing: 'focus:border-red-500 focus:ring-red-500/20',
  },
};
