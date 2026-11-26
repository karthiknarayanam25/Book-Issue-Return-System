import React, { useMemo, useState } from 'react';
import { BookOpen, Info, Search, Send } from 'lucide-react';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { getReadableErrorMessage } from '../../firebase/firestoreError';
import { createBookRequest } from '../../services/libraryService';
import { Book, BookRequest, UserAccount } from '../../types/library';

interface SearchPageProps {
  profile: UserAccount;
  books: Book[];
  myRequests: BookRequest[];
  loading: boolean;
}

const CARD_TOP_ACCENTS = [
  'from-pink-500 to-rose-500',
  'from-indigo-500 to-purple-500',
  'from-blue-500 to-cyan-500',
  'from-emerald-500 to-teal-500',
  'from-orange-500 to-amber-500',
  'from-fuchsia-500 to-pink-500',
];

export function SearchPage({ profile, books, myRequests, loading }: SearchPageProps) {
  const toast = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Available' | 'Issued'>('All');
  const [requestingBookId, setRequestingBookId] = useState<string | null>(null);

  const isStudent = profile.role === 'student';
  const isLinkedStudent = isStudent && Boolean(profile.studentId);

  const pendingRequestByBook = useMemo(() => {
    const map = new Map<string, BookRequest>();
    myRequests.forEach((req) => {
      if (req.Status === 'Pending') {
        map.set(req.Book_ID, req);
      }
    });
    return map;
  }, [myRequests]);

  const filteredBooks = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return books.filter((book) => {
      if (statusFilter !== 'All' && book.Availability !== statusFilter) return false;
      if (!q) return true;
      return (
        book.Title.toLowerCase().includes(q) ||
        book.Author.toLowerCase().includes(q) ||
        book.Book_ID.toLowerCase().includes(q) ||
        book.Publisher.toLowerCase().includes(q)
      );
    });
  }, [books, searchTerm, statusFilter]);

  const handleRequestBook = async (book: Book) => {
    if (!profile.studentId) {
      toast.error('Your account must be linked to a registered Student ID to request books.');
      return;
    }
    setRequestingBookId(book.Book_ID);
    try {
      await createBookRequest(
        {
          bookId: book.Book_ID,
          studentId: profile.studentId,
          userId: profile.uid,
        },
        profile.email
      );
      toast.success(`Borrow request submitted for "${book.Title}". Awaiting librarian approval.`);
    } catch (err) {
      toast.error(getReadableErrorMessage(err));
    } finally {
      setRequestingBookId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Unlinked student notice */}
      {isStudent && !profile.studentId && (
        <div className="bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 flex items-start gap-3 text-sm text-amber-950 dark:text-amber-200">
          <Info className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-bold">Student record not yet linked</p>
            <p className="text-xs text-amber-900 dark:text-amber-300 mt-0.5 leading-relaxed">
              Your email (<span className="font-mono font-semibold">{profile.email}</span>) does not
              match a registered student record yet. You can browse and check book availability below.
              Ask a Librarian or Administrator to register your email or link your Student ID to
              request books and view your borrowing dashboard.
            </p>
          </div>
        </div>
      )}

      {/* Live Search & Filter Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-pink-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by Title, Author, or Book ID (e.g., Python, Cormen, CSE-101)..."
              aria-label="Search library books"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-pink-500 focus:ring-2 focus:ring-pink-500/20"
            />
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <label
              htmlFor="search-availability-select"
              className="text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Availability:
            </label>
            <select
              id="search-availability-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | 'Available' | 'Issued')}
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-pink-500"
            >
              <option value="All">All</option>
              <option value="Available">Available</option>
              <option value="Issued">Issued</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing{' '}
            <span className="font-mono tabular-nums font-bold text-pink-600 dark:text-pink-400">
              {filteredBooks.length}
            </span>{' '}
            of{' '}
            <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
              {books.length}
            </span>{' '}
            catalog titles
          </span>
          <span className="font-medium">
            <span className="text-emerald-600 dark:text-emerald-400">
              {books.filter((b) => b.Availability === 'Available').length} available
            </span>{' '}
            ·{' '}
            <span className="text-amber-600 dark:text-amber-400">
              {books.filter((b) => b.Availability === 'Issued').length} issued
            </span>
          </span>
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="h-48 bg-slate-200/70 dark:bg-slate-800 rounded-2xl animate-pulse"
            />
          ))}
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-6 py-16 text-center shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-pink-50 dark:bg-pink-950/50 text-pink-600 dark:text-pink-400 flex items-center justify-center mx-auto mb-4">
            <BookOpen className="w-7 h-7" aria-hidden="true" />
          </div>
          <h3 className="font-heading text-lg font-bold text-slate-900 dark:text-white mb-1">
            No books match your search
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {books.length === 0
              ? 'The library catalog is currently empty.'
              : `No titles matched "${searchTerm}" with the "${statusFilter}" filter. Try clearing the filter or searching another keyword.`}
          </p>
          {(searchTerm || statusFilter !== 'All') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setStatusFilter('All');
              }}
              className="mt-4 px-5 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 text-white text-xs font-bold shadow-md hover:-translate-y-0.5 transition-all"
            >
              Reset Search &amp; Filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredBooks.map((book, idx) => {
            const pendingReq = pendingRequestByBook.get(book.Book_ID);
            const canRequest = isLinkedStudent && book.Availability === 'Available' && !pendingReq;
            const topGradient = CARD_TOP_ACCENTS[idx % CARD_TOP_ACCENTS.length];

            return (
              <article
                key={book.Book_ID}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm hover:-translate-y-1 hover:shadow-lg transition-all duration-200 flex flex-col justify-between"
              >
                <div className={`h-1.5 w-full bg-gradient-to-r ${topGradient}`} aria-hidden="true" />
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-start justify-between gap-3 mb-2.5">
                      <span className="font-mono tabular-nums text-xs font-bold text-pink-600 dark:text-pink-400">
                        {book.Book_ID}
                      </span>
                      <StatusBadge status={book.Availability} />
                    </div>
                    <h3 className="font-heading text-base font-bold text-slate-900 dark:text-white leading-snug mb-2">
                      {book.Title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {book.Author}
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">{book.Publisher}</p>
                  </div>

                  {isStudent && (
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      {pendingReq ? (
                        <div className="flex items-center justify-between w-full">
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                            Request submitted
                          </span>
                          <StatusBadge status="Pending" label="Pending Approval" />
                        </div>
                      ) : canRequest ? (
                        <button
                          type="button"
                          disabled={requestingBookId === book.Book_ID}
                          onClick={() => handleRequestBook(book)}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 text-white text-xs font-bold shadow-md hover:-translate-y-0.5 transition-all disabled:opacity-60"
                        >
                          <Send className="w-3.5 h-3.5" aria-hidden="true" />
                          {requestingBookId === book.Book_ID ? 'Submitting...' : 'Request Book'}
                        </button>
                      ) : !isLinkedStudent ? (
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Link Student ID to request
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Currently checked out by another member
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Student's Recent Borrow Requests */}
      {isLinkedStudent && myRequests.length > 0 && (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
              My Book Requests
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-gradient-to-r from-pink-600 to-rose-500 text-white text-xs font-semibold">
                  <th className="py-3.5 px-6">Book ID</th>
                  <th className="py-3.5 px-4">Title</th>
                  <th className="py-3.5 px-4">Requested On</th>
                  <th className="py-3.5 px-6">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {myRequests.map((req) => {
                  const book = books.find((b) => b.Book_ID === req.Book_ID);
                  return (
                    <tr
                      key={req.id}
                      className="odd:bg-white even:bg-slate-50/80 dark:odd:bg-slate-900 dark:even:bg-slate-800/40 hover:bg-pink-50/70 dark:hover:bg-pink-950/35 transition-colors"
                    >
                      <td className="py-3.5 px-6 font-mono text-xs font-bold text-pink-600 dark:text-pink-400">
                        {req.Book_ID}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                        {book?.Title || req.Book_ID}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300">
                        {req.createdAt
                          ? req.createdAt.toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : 'Just now'}
                      </td>
                      <td className="py-3.5 px-6">
                        <StatusBadge status={req.Status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
