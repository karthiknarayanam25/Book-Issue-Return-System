import React, { useMemo, useState } from 'react';
import { Check, Inbox, X } from 'lucide-react';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { getReadableErrorMessage } from '../../firebase/firestoreError';
import { approveBookRequest, rejectBookRequest } from '../../services/libraryService';
import { Book, BookRequest, RequestStatus, Student, UserAccount } from '../../types/library';

interface RequestsPageProps {
  profile: UserAccount;
  requests: BookRequest[];
  books: Book[];
  students: Student[];
  loading: boolean;
}

export function RequestsPage({
  profile,
  requests,
  books,
  students,
  loading,
}: RequestsPageProps) {
  const toast = useToast();
  const [filter, setFilter] = useState<'All' | RequestStatus>('Pending');
  const [busyId, setBusyId] = useState<string | null>(null);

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

  const filteredRequests = useMemo(() => {
    if (filter === 'All') return requests;
    return requests.filter((r) => r.Status === filter);
  }, [requests, filter]);

  const handleApprove = async (req: BookRequest) => {
    setBusyId(req.id);
    try {
      const tx = await approveBookRequest(req.id, profile.email);
      toast.success(
        `Request approved! Book ${tx.Book_ID} issued to ${tx.Student_ID} (${tx.Transaction_ID}).`
      );
    } catch (err) {
      toast.error(getReadableErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (req: BookRequest) => {
    setBusyId(req.id);
    try {
      await rejectBookRequest(req.id, profile.email);
      toast.info(`Request for book ${req.Book_ID} rejected.`);
    } catch (err) {
      toast.error(getReadableErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Review student borrow requests. Approving a request checks live availability and
          atomically issues the book for 14 days.
        </p>

        <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 self-start">
          {(['Pending', 'Approved', 'Rejected', 'All'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                filter === tab
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab}
              {tab === 'Pending' && (
                <span className="ml-1.5 font-mono">
                  ({requests.filter((r) => r.Status === 'Pending').length})
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto mb-3">
              <Inbox className="w-7 h-7" aria-hidden="true" />
            </div>
            <p className="text-base font-bold text-slate-900 dark:text-white">
              No {filter === 'All' ? '' : filter.toLowerCase()} borrow requests
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              When students request an available book from the Search Catalog, it appears here live.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-xs font-semibold">
                  <th className="py-3.5 px-6">Book</th>
                  <th className="py-3.5 px-4">Student</th>
                  <th className="py-3.5 px-4">Catalog Status</th>
                  <th className="py-3.5 px-4">Requested At</th>
                  <th className="py-3.5 px-4">Request Status</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredRequests.map((req) => {
                  const book = bookMap.get(req.Book_ID);
                  const student = studentMap.get(req.Student_ID);
                  const isPending = req.Status === 'Pending';
                  const isBusy = busyId === req.id;

                  return (
                    <tr
                      key={req.id}
                      className="odd:bg-white even:bg-slate-50/80 dark:odd:bg-slate-900 dark:even:bg-slate-800/40 hover:bg-amber-50/70 dark:hover:bg-amber-950/35 transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {book?.Title || req.Book_ID}
                        </p>
                        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {req.Book_ID}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {student?.Student_Name || req.Student_ID}
                        </p>
                        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {req.Student_ID}
                          {student ? ` · ${student.Department}` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        {book ? (
                          <StatusBadge status={book.Availability} />
                        ) : (
                          <span className="text-xs text-slate-400">Unknown</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {req.createdAt
                          ? req.createdAt.toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Just now'}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={req.Status} />
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        {isPending ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleApprove(req)}
                              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white text-xs font-bold shadow-sm hover:-translate-y-0.5 transition-all disabled:opacity-50"
                            >
                              <Check className="w-3.5 h-3.5" />
                              {isBusy ? 'Processing...' : 'Approve & Issue'}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleReject(req)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white text-xs font-bold transition-colors disabled:opacity-50"
                            >
                              <X className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Completed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
