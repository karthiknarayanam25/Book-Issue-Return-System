import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, CheckCircle2, RotateCcw, Search } from 'lucide-react';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { getReadableErrorMessage } from '../../firebase/firestoreError';
import { returnBook } from '../../services/libraryService';
import { formatDisplayDate, getOverdueDays, isOverdue } from '../../services/validation';
import { Book, Student, Transaction, UserAccount } from '../../types/library';

interface ReturnPageProps {
  profile: UserAccount;
  books: Book[];
  students: Student[];
  transactions: Transaction[];
  loading: boolean;
}

export function ReturnPage({
  profile,
  books,
  students,
  transactions,
  loading,
}: ReturnPageProps) {
  const toast = useToast();

  const [quickId, setQuickId] = useState('');
  const [tableFilter, setTableFilter] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [returningId, setReturningId] = useState<string | null>(null);
  const [quickReturning, setQuickReturning] = useState(false);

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

  const issuedTransactions = useMemo(() => {
    const q = tableFilter.trim().toLowerCase();
    return transactions
      .filter((tx) => tx.Status === 'Issued')
      .filter((tx) => {
        if (overdueOnly && !isOverdue(tx.Due_Date, tx.Status)) return false;
        if (!q) return true;
        const book = bookMap.get(tx.Book_ID);
        const student = studentMap.get(tx.Student_ID);
        return (
          tx.Transaction_ID.toLowerCase().includes(q) ||
          tx.Book_ID.toLowerCase().includes(q) ||
          tx.Student_ID.toLowerCase().includes(q) ||
          (book?.Title.toLowerCase().includes(q) ?? false) ||
          (student?.Student_Name.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => a.Due_Date.localeCompare(b.Due_Date));
  }, [transactions, tableFilter, overdueOnly, bookMap, studentMap]);

  const totalActiveCount = useMemo(
    () => transactions.filter((t) => t.Status === 'Issued').length,
    [transactions]
  );

  const totalOverdueCount = useMemo(
    () => transactions.filter((t) => isOverdue(t.Due_Date, t.Status)).length,
    [transactions]
  );

  const handleReturnByTx = async (tx: Transaction) => {
    setReturningId(tx.Transaction_ID);
    try {
      const updated = await returnBook(tx.Transaction_ID, profile.email);
      toast.success(
        `Returned book ${updated.Book_ID} on ${formatDisplayDate(updated.Return_Date)}. Book is now Available.`
      );
    } catch (err) {
      toast.error(getReadableErrorMessage(err));
    } finally {
      setReturningId(null);
    }
  };

  const handleQuickReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickId.trim()) {
      toast.error('Please enter a Book ID or Transaction ID.');
      return;
    }
    setQuickReturning(true);
    try {
      const updated = await returnBook(quickId.trim(), profile.email);
      toast.success(
        `Returned book ${updated.Book_ID} (${updated.Transaction_ID}). Status updated to Available.`
      );
      setQuickId('');
    } catch (err) {
      toast.error(getReadableErrorMessage(err));
    } finally {
      setQuickReturning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Quick Return by Book_ID or Transaction_ID */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
        <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white mb-1">
          Quick Return by Book ID or Transaction ID
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Enter either the catalog Book ID (e.g., <span className="font-mono font-semibold text-purple-600 dark:text-purple-400">CSE-101</span>) or the
          Transaction ID to record today’s return date and mark the book Available immediately.
        </p>

        <form onSubmit={handleQuickReturn} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={quickId}
            onChange={(e) => setQuickId(e.target.value)}
            placeholder="Enter Book_ID or Transaction_ID..."
            aria-label="Book ID or Transaction ID to return"
            className="flex-1 max-w-md px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm text-slate-900 dark:text-white placeholder:font-sans placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
          />
          <button
            type="submit"
            disabled={quickReturning}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700 text-white text-sm font-bold shadow-md shadow-purple-500/25 hover:shadow-lg hover:-translate-y-0.5 transition-all disabled:opacity-50 whitespace-nowrap"
          >
            <ArrowLeftRight className="w-4 h-4" />
            {quickReturning ? 'Processing Return...' : 'Process Return'}
          </button>
        </form>
      </section>

      {/* Filter Bar for Active Loans */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-purple-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={tableFilter}
            onChange={(e) => setTableFilter(e.target.value)}
            placeholder="Filter currently issued books by ID, title, or student..."
            aria-label="Filter issued books"
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-purple-500 focus:ring-2 focus:ring-purple-500/20"
          />
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setOverdueOnly(false)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
              !overdueOnly
                ? 'bg-gradient-to-r from-purple-600 to-violet-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All Issued ({totalActiveCount})
          </button>
          <button
            type="button"
            onClick={() => setOverdueOnly(true)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
              overdueOnly
                ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-sm'
                : 'text-red-600 dark:text-red-400 hover:text-red-700'
            }`}
          >
            Overdue ({totalOverdueCount})
          </button>
        </div>
      </div>

      {/* Currently Issued Books Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : issuedTransactions.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
            </div>
            <p className="text-base font-bold text-slate-900 dark:text-white">
              {overdueOnly
                ? 'No overdue books right now'
                : totalActiveCount === 0
                  ? 'All catalog books are currently on the shelves'
                  : 'No issued books match your search'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {totalActiveCount === 0
                ? 'Issue a book from the Book Issue page to track active loans.'
                : 'Clear your filter to view all active loans.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-gradient-to-r from-purple-600 to-violet-600 text-white text-xs font-semibold">
                  <th className="py-3.5 px-6">Transaction ID</th>
                  <th className="py-3.5 px-4">Book</th>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Issue Date</th>
                  <th className="py-3.5 px-4">Due Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {issuedTransactions.map((tx) => {
                  const book = bookMap.get(tx.Book_ID);
                  const student = studentMap.get(tx.Student_ID);
                  const overdue = isOverdue(tx.Due_Date, tx.Status);
                  const daysLate = getOverdueDays(tx.Due_Date, tx.Status);
                  const busy = returningId === tx.Transaction_ID;

                  return (
                    <tr
                      key={tx.Transaction_ID}
                      className={
                        overdue
                          ? 'bg-red-50/50 dark:bg-red-950/25 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors'
                          : 'odd:bg-white even:bg-slate-50/80 dark:odd:bg-slate-900 dark:even:bg-slate-800/40 hover:bg-purple-50/70 dark:hover:bg-purple-950/35 transition-colors'
                      }
                    >
                      <td className="py-3.5 px-6 font-mono tabular-nums text-xs font-semibold text-purple-600 dark:text-purple-400 whitespace-nowrap">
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
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatDisplayDate(tx.Issue_Date)}
                      </td>
                      <td
                        className={`py-3.5 px-4 font-mono tabular-nums text-xs whitespace-nowrap ${
                          overdue
                            ? 'text-red-600 dark:text-red-400 font-bold'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {formatDisplayDate(tx.Due_Date)}
                      </td>
                      <td className="py-3.5 px-4">
                        {overdue ? (
                          <StatusBadge status="Overdue" label={`Overdue (${daysLate}d)`} />
                        ) : (
                          <StatusBadge status="Issued" />
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReturnByTx(tx)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white text-xs font-bold shadow-sm hover:-translate-y-0.5 transition-all disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          {busy ? 'Returning...' : 'Return'}
                        </button>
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
