import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookCheck,
  BookMarked,
  BookOpen,
  Clock,
  Database,
  History,
  Inbox,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '../../components/StatusBadge';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { getReadableErrorMessage } from '../../firebase/firestoreError';
import { seedSampleData } from '../../services/libraryService';
import { addDaysISO, formatDisplayDate, getOverdueDays, getTodayISO, isOverdue } from '../../services/validation';
import {
  AppRoute,
  Book,
  BookRequest,
  Student,
  Transaction,
  UserAccount,
} from '../../types/library';

interface DashboardPageProps {
  profile: UserAccount;
  books: Book[];
  students: Student[];
  transactions: Transaction[];
  requests: BookRequest[];
  loading: boolean;
  onNavigate: (route: AppRoute) => void;
}

const WEEK_BAR_COLORS = ['#6366F1', '#3B82F6', '#14B8A6', '#F97316', '#EC4899', '#8B5CF6'];

export function DashboardPage({
  profile,
  books,
  students,
  transactions,
  requests,
  loading,
  onNavigate,
}: DashboardPageProps) {
  const toast = useToast();
  const { isDark } = useTheme();
  const [seeding, setSeeding] = useState(false);

  const isStaff = profile.role === 'admin' || profile.role === 'librarian';

  const bookMap = useMemo(() => {
    const map = new Map<string, Book>();
    books.forEach((b) => map.set(b.Book_ID, b));
    return map;
  }, [books]);

  const studentMap = useMemo(() => {
    const map = new Map<string, Student>();
    students.forEach((s) => map.set(s.Student_ID, s));
    return map;
  }, [students]);

  const stats = useMemo(() => {
    const totalBooks = books.length;
    const availableBooks = books.filter((b) => b.Availability === 'Available').length;
    const issuedBooks = books.filter((b) => b.Availability === 'Issued').length;
    const totalStudents = students.length;
    const overdueTxs = transactions.filter((t) => isOverdue(t.Due_Date, t.Status));
    const pendingRequests = requests.filter((r) => r.Status === 'Pending').length;
    return {
      totalBooks,
      availableBooks,
      issuedBooks,
      totalStudents,
      overdueCount: overdueTxs.length,
      pendingRequests,
    };
  }, [books, students, transactions, requests]);

  // Weekly transactions bar chart (last 6 rolling 7-day weeks)
  const weeklyTransactionsData = useMemo(() => {
    const today = getTodayISO();
    const buckets: { label: string; start: string; end: string; count: number; color: string }[] = [];

    for (let i = 5; i >= 0; i--) {
      const end = addDaysISO(today, -i * 7);
      const start = addDaysISO(end, -6);
      const [sy, sm, sd] = start.split('-').map(Number);
      const dt = new Date(sy, sm - 1, sd);
      const shortLabel =
        i === 0
          ? 'This Week'
          : dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });

      const count = transactions.filter(
        (tx) => tx.Issue_Date >= start && tx.Issue_Date <= end
      ).length;

      buckets.push({
        label: shortLabel,
        start,
        end,
        count,
        color: WEEK_BAR_COLORS[5 - i],
      });
    }
    return buckets;
  }, [transactions]);

  const donutData = useMemo(
    () => [
      { name: 'Available', value: stats.availableBooks, color: '#10B981' },
      { name: 'Issued', value: stats.issuedBooks, color: '#F97316' },
    ],
    [stats.availableBooks, stats.issuedBooks]
  );

  const handleLoadSampleData = async () => {
    setSeeding(true);
    try {
      const res = await seedSampleData(profile.email);
      toast.success(
        `Sample library data loaded: ${res.booksAdded} CSE books, ${res.studentsAdded} students, and ${res.transactionsAdded} transactions.`
      );
    } catch (err) {
      toast.error(getReadableErrorMessage(err));
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="h-32 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse"
            />
          ))}
        </div>
        <div className="h-72 rounded-2xl bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  // =========================================================================
  // Student Dashboard View
  // =========================================================================
  if (!isStaff) {
    const activeLoans = transactions.filter((t) => t.Status === 'Issued');
    const pastLoans = transactions.filter((t) => t.Status === 'Returned');
    const overdueLoans = activeLoans.filter((t) => isOverdue(t.Due_Date, t.Status));
    const pendingReqs = requests.filter((r) => r.Status === 'Pending');

    return (
      <div className="space-y-7">
        {/* Welcome Banner */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 mb-1">
              Student Library Portal
            </p>
            <h2 className="font-heading text-2xl font-bold text-slate-900 dark:text-white">
              Welcome back, {profile.name}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Student ID:{' '}
              <span className="font-mono font-semibold text-slate-900 dark:text-white">
                {profile.studentId || 'Not Linked'}
              </span>{' '}
              · {profile.email}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('search')}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 text-white text-sm font-semibold shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all whitespace-nowrap shrink-0"
          >
            Browse &amp; Request Books
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Colorful Student KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="rounded-2xl p-5 bg-gradient-to-br from-orange-500 to-amber-500 text-white shadow-lg shadow-orange-500/20 hover:-translate-y-1 hover:shadow-xl transition-all duration-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-white/90">Currently Issued</span>
              <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center">
                <BookMarked className="w-6 h-6 text-white" aria-hidden="true" />
              </div>
            </div>
            <p className="font-mono tabular-nums text-4xl font-extrabold">{activeLoans.length}</p>
            <p className="text-xs text-white/90 mt-1.5 font-medium">
              {overdueLoans.length > 0
                ? `${overdueLoans.length} overdue — please return soon`
                : 'All active loans on schedule'}
            </p>
          </div>

          <div className="rounded-2xl p-5 bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg shadow-blue-500/20 hover:-translate-y-1 hover:shadow-xl transition-all duration-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-white/90">Pending Requests</span>
              <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center">
                <Clock className="w-6 h-6 text-white" aria-hidden="true" />
              </div>
            </div>
            <p className="font-mono tabular-nums text-4xl font-extrabold">{pendingReqs.length}</p>
            <p className="text-xs text-white/90 mt-1.5 font-medium">Awaiting librarian approval</p>
          </div>

          <div className="rounded-2xl p-5 bg-gradient-to-br from-purple-600 to-fuchsia-600 text-white shadow-lg shadow-purple-500/20 hover:-translate-y-1 hover:shadow-xl transition-all duration-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold text-white/90">Books Returned</span>
              <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center">
                <History className="w-6 h-6 text-white" aria-hidden="true" />
              </div>
            </div>
            <p className="font-mono tabular-nums text-4xl font-extrabold">{pastLoans.length}</p>
            <p className="text-xs text-white/90 mt-1.5 font-medium">Completed borrowing history</p>
          </div>
        </div>

        {/* Currently Issued Books */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <h3 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
              My Currently Issued Books
            </h3>
            <span className="font-mono tabular-nums text-xs font-semibold text-orange-600 dark:text-orange-400">
              {activeLoans.length} active
            </span>
          </div>

          {activeLoans.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
                You do not have any books issued right now.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('search')}
                className="text-sm font-bold text-pink-600 dark:text-pink-400 hover:underline"
              >
                Search available books in the CSE catalog
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-gradient-to-r from-orange-500 to-amber-500 text-white text-xs font-semibold">
                    <th className="py-3.5 px-6">Book</th>
                    <th className="py-3.5 px-4">Transaction ID</th>
                    <th className="py-3.5 px-4">Issue Date</th>
                    <th className="py-3.5 px-4">Due Date</th>
                    <th className="py-3.5 px-6">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {activeLoans.map((tx) => {
                    const book = bookMap.get(tx.Book_ID);
                    const overdue = isOverdue(tx.Due_Date, tx.Status);
                    const daysLate = getOverdueDays(tx.Due_Date, tx.Status);
                    return (
                      <tr
                        key={tx.Transaction_ID}
                        className="odd:bg-white even:bg-slate-50/80 dark:odd:bg-slate-900 dark:even:bg-slate-800/40 hover:bg-orange-50/70 dark:hover:bg-orange-950/30 transition-colors"
                      >
                        <td className="py-3.5 px-6">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {book?.Title || tx.Book_ID}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono">{tx.Book_ID}</span>
                            {book ? ` · ${book.Author}` : ''}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                          {tx.Transaction_ID}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                          {formatDisplayDate(tx.Issue_Date)}
                        </td>
                        <td
                          className={`py-3.5 px-4 font-mono tabular-nums text-xs font-semibold ${
                            overdue
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {formatDisplayDate(tx.Due_Date)}
                        </td>
                        <td className="py-3.5 px-6">
                          {overdue ? (
                            <StatusBadge status="Overdue" label={`Overdue (${daysLate}d)`} />
                          ) : (
                            <StatusBadge status="Issued" />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Borrowing History */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <h3 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
              My Borrowing History
            </h3>
            <span className="font-mono tabular-nums text-xs font-semibold text-purple-600 dark:text-purple-400">
              {transactions.length} total records
            </span>
          </div>

          {transactions.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No past borrowing records yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-xs font-semibold">
                    <th className="py-3.5 px-6">Book</th>
                    <th className="py-3.5 px-4">Issued</th>
                    <th className="py-3.5 px-4">Due</th>
                    <th className="py-3.5 px-4">Returned</th>
                    <th className="py-3.5 px-6">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {transactions.map((tx) => {
                    const book = bookMap.get(tx.Book_ID);
                    const overdue = isOverdue(tx.Due_Date, tx.Status);
                    return (
                      <tr
                        key={tx.Transaction_ID}
                        className="odd:bg-white even:bg-slate-50/80 dark:odd:bg-slate-900 dark:even:bg-slate-800/40 hover:bg-purple-50/70 dark:hover:bg-purple-950/30 transition-colors"
                      >
                        <td className="py-3.5 px-6">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {book?.Title || tx.Book_ID}
                          </p>
                          <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                            {tx.Book_ID}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                          {formatDisplayDate(tx.Issue_Date)}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                          {formatDisplayDate(tx.Due_Date)}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300">
                          {formatDisplayDate(tx.Return_Date)}
                        </td>
                        <td className="py-3.5 px-6">
                          <StatusBadge status={overdue ? 'Overdue' : tx.Status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    );
  }

  // =========================================================================
  // Librarian / Administrator Dashboard View
  // =========================================================================
  const isEmptyDatabase = books.length === 0 && students.length === 0;
  const recentTransactions = transactions.slice(0, 8);

  const kpiCards = [
    {
      label: 'Total Books',
      value: stats.totalBooks,
      sub: 'In CSE catalog',
      icon: BookOpen,
      gradient: 'from-blue-500 via-blue-600 to-indigo-600',
      shadow: 'shadow-blue-500/25',
      route: 'books' as AppRoute,
    },
    {
      label: 'Available Books',
      value: stats.availableBooks,
      sub: 'Ready to issue',
      icon: BookCheck,
      gradient: 'from-emerald-500 via-green-500 to-teal-600',
      shadow: 'shadow-emerald-500/25',
      route: 'search' as AppRoute,
    },
    {
      label: 'Issued Books',
      value: stats.issuedBooks,
      sub: 'Checked out now',
      icon: BookMarked,
      gradient: 'from-orange-500 via-amber-500 to-yellow-500',
      shadow: 'shadow-orange-500/25',
      route: 'return' as AppRoute,
    },
    {
      label: 'Total Students',
      value: stats.totalStudents,
      sub: 'Registered members',
      icon: Users,
      gradient: 'from-purple-600 via-violet-600 to-fuchsia-600',
      shadow: 'shadow-purple-500/25',
      route: 'members' as AppRoute,
    },
    {
      label: 'Overdue Books',
      value: stats.overdueCount,
      sub: stats.overdueCount > 0 ? 'Past 14-day due date' : 'All loans on time',
      icon: AlertTriangle,
      gradient: 'from-red-500 via-rose-500 to-pink-600',
      shadow: 'shadow-red-500/25',
      route: 'return' as AppRoute,
    },
  ];

  const axisTickColor = isDark ? '#94A3B8' : '#475569';
  const gridColor = isDark ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
    border: isDark ? '1px solid #334155' : '1px solid #E2E8F0',
    borderRadius: '12px',
    fontSize: '12px',
    color: isDark ? '#F8FAFC' : '#0F172A',
  };

  return (
    <div className="space-y-7">
      {/* Admin-only Sample Data Banner when Firestore is Empty */}
      {profile.role === 'admin' && isEmptyDatabase && (
        <div className="rounded-2xl p-6 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0 ring-1 ring-white/30">
              <Database className="w-6 h-6 text-white" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-heading text-xl font-bold text-white">
                Initialize the CSE Library Catalog
              </h2>
              <p className="text-sm text-white/90 mt-1 max-w-2xl">
                Your Firestore database is empty. Load the starter CSE dataset with 20 textbooks
                (Python, DBMS, DSA, AI, OS, Networks), 10 students across CSE tracks, and 8
                transactions including 2 overdue loans.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleLoadSampleData}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white text-indigo-700 text-sm font-bold shadow-lg hover:bg-slate-100 hover:-translate-y-0.5 transition-all disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <Database className="w-4 h-4" />
            {seeding ? 'Loading Sample Data...' : 'Load Sample Data'}
          </button>
        </div>
      )}

      {/* 5 Bright Gradient KPI Cards with Large Icons & Hover Lift */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.route)}
              className={`group text-left rounded-2xl p-5 bg-gradient-to-br ${card.gradient} text-white shadow-lg ${card.shadow} hover:-translate-y-1.5 hover:shadow-xl transition-all duration-200`}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs font-bold text-white/90">{card.label}</span>
                <div className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform duration-200">
                  <Icon className="w-6 h-6 text-white" aria-hidden="true" />
                </div>
              </div>
              <p className="font-mono tabular-nums text-4xl font-extrabold tracking-tight">
                {card.value}
              </p>
              <p className="text-xs text-white/85 mt-1.5 font-medium">{card.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Colorful Charts Row: Donut (Available vs Issued) + Bar (Transactions per Week) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Bar Chart: Transactions per Week */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
                Transactions per Week
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Weekly book issues recorded over the past 6 weeks
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('issue')}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs font-bold shadow-md hover:-translate-y-0.5 transition-all whitespace-nowrap"
            >
              + Issue a Book
            </button>
          </div>

          <div className="h-64 w-full">
            {transactions.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                Issue books or load sample data to see weekly activity bars.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={weeklyTransactionsData}
                  margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: axisTickColor, fontSize: 12, fontWeight: 500 }}
                    axisLine={{ stroke: gridColor }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: axisTickColor, fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: isDark ? 'rgba(99,102,241,0.12)' : 'rgba(99,102,241,0.06)' }}
                    contentStyle={tooltipStyle}
                    formatter={(value: unknown) => [`${value} issued`, 'Transactions']}
                  />
                  <Bar dataKey="count" radius={[10, 10, 0, 0]} maxBarSize={48}>
                    {weeklyTransactionsData.map((entry) => (
                      <Cell key={entry.label} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Donut Chart: Available vs Issued */}
        <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
              Available vs Issued Books
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
              Real-time catalog shelf availability ratio
            </p>
          </div>

          <div className="relative h-52 w-full flex items-center justify-center">
            {stats.totalBooks === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">No books in catalog yet.</p>
            ) : (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={84}
                      paddingAngle={4}
                      cornerRadius={6}
                    >
                      {donutData.map((item) => (
                        <Cell key={item.name} fill={item.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono tabular-nums text-2xl font-extrabold text-slate-900 dark:text-white">
                    {stats.totalBooks}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Total Books
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" aria-hidden="true" />
                Available ({stats.totalBooks > 0 ? Math.round((stats.availableBooks / stats.totalBooks) * 100) : 0}%)
              </span>
              <span className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                <span className="w-3 h-3 rounded-full bg-orange-500 inline-block" aria-hidden="true" />
                Issued ({stats.totalBooks > 0 ? Math.round((stats.issuedBooks / stats.totalBooks) * 100) : 0}%)
              </span>
            </div>
            {stats.pendingRequests > 0 && (
              <button
                type="button"
                onClick={() => onNavigate('requests')}
                className="inline-flex items-center gap-1 font-bold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                <Inbox className="w-3.5 h-3.5" />
                {stats.pendingRequests} pending
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Recent Transactions Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
              Recent Transactions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Latest issue and return records updated in real time
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline whitespace-nowrap"
          >
            View All Reports →
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
              No transactions recorded yet.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('issue')}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 text-white text-xs font-bold shadow-md hover:-translate-y-0.5 transition-all"
            >
              Issue First Book
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 text-white text-xs font-semibold">
                  <th className="py-3.5 px-6">Transaction ID</th>
                  <th className="py-3.5 px-4">Book</th>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Issue Date</th>
                  <th className="py-3.5 px-4">Due Date</th>
                  <th className="py-3.5 px-6">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {recentTransactions.map((tx) => {
                  const book = bookMap.get(tx.Book_ID);
                  const student = studentMap.get(tx.Student_ID);
                  const overdue = isOverdue(tx.Due_Date, tx.Status);
                  const daysLate = getOverdueDays(tx.Due_Date, tx.Status);
                  return (
                    <tr
                      key={tx.Transaction_ID}
                      className="odd:bg-white even:bg-slate-50/80 dark:odd:bg-slate-900 dark:even:bg-slate-800/40 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/35 transition-colors"
                    >
                      <td className="py-3.5 px-6 font-mono tabular-nums text-xs font-medium text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                        {tx.Transaction_ID}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white line-clamp-1">
                          {book?.Title || tx.Book_ID}
                        </p>
                        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {tx.Book_ID}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {student?.Student_Name || tx.Student_ID}
                        </p>
                        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {tx.Student_ID}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatDisplayDate(tx.Issue_Date)}
                      </td>
                      <td
                        className={`py-3.5 px-4 font-mono tabular-nums text-xs whitespace-nowrap ${
                          overdue
                            ? 'text-red-600 dark:text-red-400 font-bold'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {formatDisplayDate(tx.Due_Date)}
                      </td>
                      <td className="py-3.5 px-6">
                        {overdue ? (
                          <StatusBadge status="Overdue" label={`Overdue (${daysLate}d)`} />
                        ) : (
                          <StatusBadge status={tx.Status} />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
