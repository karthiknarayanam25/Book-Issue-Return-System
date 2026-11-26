import React, { useMemo, useState } from 'react';
import { Download, Printer, RotateCcw, Search } from 'lucide-react';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { formatDisplayDate, getOverdueDays, getTodayISO, isOverdue } from '../../services/validation';
import { Book, Student, Transaction } from '../../types/library';

type ReportStatusFilter = 'All' | 'Issued' | 'Returned' | 'Overdue';

interface ReportsPageProps {
  books: Book[];
  students: Student[];
  transactions: Transaction[];
  loading: boolean;
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return /[",\n\r]/.test(safe) ? `"${safe}"` : safe;
}

export function ReportsPage({ books, students, transactions, loading }: ReportsPageProps) {
  const toast = useToast();

  const [statusFilter, setStatusFilter] = useState<ReportStatusFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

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

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      const overdue = isOverdue(tx.Due_Date, tx.Status);

      if (statusFilter === 'Issued' && tx.Status !== 'Issued') return false;
      if (statusFilter === 'Returned' && tx.Status !== 'Returned') return false;
      if (statusFilter === 'Overdue' && !overdue) return false;

      if (dateFrom && tx.Issue_Date < dateFrom) return false;
      if (dateTo && tx.Issue_Date > dateTo) return false;

      if (!q) return true;
      const book = bookMap.get(tx.Book_ID);
      const student = studentMap.get(tx.Student_ID);
      return (
        tx.Transaction_ID.toLowerCase().includes(q) ||
        tx.Book_ID.toLowerCase().includes(q) ||
        tx.Student_ID.toLowerCase().includes(q) ||
        (book?.Title.toLowerCase().includes(q) ?? false) ||
        (student?.Student_Name.toLowerCase().includes(q) ?? false) ||
        (student?.Department.toLowerCase().includes(q) ?? false)
      );
    });
  }, [transactions, statusFilter, searchQuery, dateFrom, dateTo, bookMap, studentMap]);

  const handleExportCsv = () => {
    if (filteredTransactions.length === 0) {
      toast.info('No visible records to export.');
      return;
    }

    const headers = [
      'Transaction_ID',
      'Book_ID',
      'Book_Title',
      'Student_ID',
      'Student_Name',
      'Department',
      'Issue_Date',
      'Due_Date',
      'Return_Date',
      'Status',
    ];

    const rows = filteredTransactions.map((tx) => {
      const book = bookMap.get(tx.Book_ID);
      const student = studentMap.get(tx.Student_ID);
      const overdue = isOverdue(tx.Due_Date, tx.Status);
      const statusLabel = overdue ? `Overdue (${getOverdueDays(tx.Due_Date, tx.Status)}d)` : tx.Status;
      return [
        tx.Transaction_ID,
        tx.Book_ID,
        book?.Title || '',
        tx.Student_ID,
        student?.Student_Name || '',
        student?.Department || '',
        tx.Issue_Date,
        tx.Due_Date,
        tx.Return_Date || '',
        statusLabel,
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    const csv = [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `library-transactions-${statusFilter.toLowerCase()}-${getTodayISO()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(`Exported ${filteredTransactions.length} transaction record(s) to CSV.`);
  };

  const handlePrint = () => {
    window.print();
  };

  const resetFilters = () => {
    setStatusFilter('All');
    setSearchQuery('');
    setDateFrom('');
    setDateTo('');
  };

  const hasActiveFilters = Boolean(statusFilter !== 'All' || searchQuery || dateFrom || dateTo);

  return (
    <div className="space-y-6">
      {/* Print-only Header */}
      <div className="hidden print-only mb-4 pb-3 border-b border-black">
        <h1 className="font-heading text-xl font-bold">
          Book Issue Return System — Transaction Report
        </h1>
        <p className="text-xs mt-1">
          Vasireddy Venkatadri International Technological University - Dept. of CSE · Generated on{' '}
          {formatDisplayDate(getTodayISO())} · Filter: {statusFilter} ({filteredTransactions.length}{' '}
          records)
        </p>
      </div>

      {/* Action Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Audit complete issue and return records, filter by status or issue date range, export CSV,
          or print a formatted library report.
        </p>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-700 hover:to-cyan-700 text-white text-xs font-bold shadow-md shadow-teal-500/25 hover:shadow-lg hover:-translate-y-0.5 transition-all whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 text-xs font-bold hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Print Report
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      <section className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center justify-between">
          {/* Segmented Status Filter */}
          <div className="inline-flex flex-wrap items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 self-start">
            {(['All', 'Issued', 'Returned', 'Overdue'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  statusFilter === tab
                    ? tab === 'Overdue'
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-sm'
                      : 'bg-gradient-to-r from-teal-600 to-cyan-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Search */}
          <div className="relative flex-1 lg:max-w-sm">
            <Search
              className="w-4 h-4 text-teal-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student, book, or transaction ID..."
              aria-label="Search transaction records"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
            />
          </div>
        </div>

        {/* Date Range Filter */}
        <div className="flex flex-wrap items-end gap-4 pt-3 border-t border-slate-200 dark:border-slate-800">
          <div>
            <label
              htmlFor="report-date-from"
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              Issue Date From
            </label>
            <input
              id="report-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs text-slate-900 dark:text-white focus:outline-none focus:border-teal-500"
            />
          </div>

          <div>
            <label
              htmlFor="report-date-to"
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              Issue Date To
            </label>
            <input
              id="report-date-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs text-slate-900 dark:text-white focus:outline-none focus:border-teal-500"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filters
            </button>
          )}

          <div className="ml-auto text-xs text-slate-500 dark:text-slate-400 self-center">
            Showing{' '}
            <span className="font-mono tabular-nums font-bold text-teal-600 dark:text-teal-400">
              {filteredTransactions.length}
            </span>{' '}
            of{' '}
            <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
              {transactions.length}
            </span>{' '}
            transactions
          </div>
        </div>
      </section>

      {/* Transactions Table */}
      <section className="print-full-width bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-base font-bold text-slate-900 dark:text-white">
              No transaction records match
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Try widening your date range or clearing the status filter.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-gradient-to-r from-teal-600 to-cyan-600 text-white text-xs font-semibold">
                  <th className="py-3.5 px-5">Transaction ID</th>
                  <th className="py-3.5 px-4">Book</th>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Issue Date</th>
                  <th className="py-3.5 px-4">Due Date</th>
                  <th className="py-3.5 px-4">Return Date</th>
                  <th className="py-3.5 px-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredTransactions.map((tx) => {
                  const book = bookMap.get(tx.Book_ID);
                  const student = studentMap.get(tx.Student_ID);
                  const overdue = isOverdue(tx.Due_Date, tx.Status);
                  const daysLate = getOverdueDays(tx.Due_Date, tx.Status);

                  return (
                    <tr
                      key={tx.Transaction_ID}
                      className={
                        overdue
                          ? 'bg-red-50/45 dark:bg-red-950/25 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors'
                          : 'odd:bg-white even:bg-slate-50/80 dark:odd:bg-slate-900 dark:even:bg-slate-800/40 hover:bg-teal-50/70 dark:hover:bg-teal-950/35 transition-colors'
                      }
                    >
                      <td className="py-3.5 px-5 font-mono tabular-nums text-xs font-semibold text-teal-600 dark:text-teal-400 whitespace-nowrap">
                        {tx.Transaction_ID}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white">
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
                          {student ? ` · ${student.Department}` : ''}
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
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatDisplayDate(tx.Return_Date)}
                      </td>
                      <td className="py-3.5 px-5">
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
