import React, { useMemo, useState } from 'react';
import { AlertCircle, BookMarked, Calendar, CheckCircle2, Search, UserCheck } from 'lucide-react';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { getReadableErrorMessage } from '../../firebase/firestoreError';
import { issueBook } from '../../services/libraryService';
import { addDaysISO, formatDisplayDate, getTodayISO } from '../../services/validation';
import { Book, DEFAULT_LOAN_DAYS, Student, Transaction, UserAccount } from '../../types/library';

interface IssuePageProps {
  profile: UserAccount;
  books: Book[];
  students: Student[];
}

export function IssuePage({ profile, books, students }: IssuePageProps) {
  const toast = useToast();

  const [studentQuery, setStudentQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');

  const [bookQuery, setBookQuery] = useState('');
  const [selectedBookId, setSelectedBookId] = useState('');

  const [issueDate, setIssueDate] = useState(getTodayISO());
  const [submitting, setSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [lastIssuedTx, setLastIssuedTx] = useState<Transaction | null>(null);

  const dueDate = useMemo(() => addDaysISO(issueDate, DEFAULT_LOAN_DAYS), [issueDate]);

  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.Student_ID.toLowerCase().includes(q) ||
        s.Student_Name.toLowerCase().includes(q) ||
        s.Department.toLowerCase().includes(q) ||
        s.Email.toLowerCase().includes(q)
    );
  }, [students, studentQuery]);

  const filteredBooks = useMemo(() => {
    const q = bookQuery.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.Book_ID.toLowerCase().includes(q) ||
        b.Title.toLowerCase().includes(q) ||
        b.Author.toLowerCase().includes(q)
    );
  }, [books, bookQuery]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.Student_ID === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  const selectedBook = useMemo(
    () => books.find((b) => b.Book_ID === selectedBookId) || null,
    [books, selectedBookId]
  );

  const isSelectedBookUnavailable = selectedBook?.Availability === 'Issued';

  const handleIssueSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    setLastIssuedTx(null);

    if (!selectedStudent) {
      const msg = 'Please select a registered student before issuing a book.';
      setErrorBanner(msg);
      return;
    }
    if (!selectedBook) {
      const msg = 'Please select a book from the catalog.';
      setErrorBanner(msg);
      return;
    }

    if (selectedBook.Availability !== 'Available') {
      const msg = 'Book is currently unavailable';
      setErrorBanner(msg);
      toast.error(msg);
      return;
    }

    setSubmitting(true);
    try {
      const tx = await issueBook(
        {
          bookId: selectedBook.Book_ID,
          studentId: selectedStudent.Student_ID,
          issueDate,
          loanDays: DEFAULT_LOAN_DAYS,
        },
        profile.email
      );
      setLastIssuedTx(tx);
      setSelectedBookId('');
      toast.success(
        `Issued "${selectedBook.Title}" to ${selectedStudent.Student_Name} (${tx.Transaction_ID}).`
      );
    } catch (err) {
      const msg = getReadableErrorMessage(err);
      setErrorBanner(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Select a registered student and a catalog book to issue a {DEFAULT_LOAN_DAYS}-day loan.
        Availability is verified atomically inside a Firestore transaction to prevent duplicate
        issues.
      </p>

      {errorBanner && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm text-red-900 dark:text-red-200"
        >
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-bold">Unable to issue book</p>
            <p className="text-xs text-red-800 dark:text-red-300 mt-0.5">{errorBanner}</p>
          </div>
        </div>
      )}

      {lastIssuedTx && (
        <div
          role="status"
          className="flex items-start gap-3 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-950 dark:text-emerald-200"
        >
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-bold">Book issued successfully</p>
            <p className="text-xs text-emerald-900 dark:text-emerald-300 mt-0.5">
              Transaction{' '}
              <span className="font-mono font-bold">{lastIssuedTx.Transaction_ID}</span> · Book{' '}
              <span className="font-mono font-semibold">{lastIssuedTx.Book_ID}</span> issued to{' '}
              <span className="font-mono font-semibold">{lastIssuedTx.Student_ID}</span> · Due{' '}
              <span className="font-mono font-bold">{formatDisplayDate(lastIssuedTx.Due_Date)}</span>
            </p>
          </div>
        </div>
      )}

      <form onSubmit={handleIssueSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Step 1: Select Student */}
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-gradient-to-br from-orange-500 to-amber-500 text-white text-xs font-bold flex items-center justify-center">
                1
              </span>
              Select Student
            </h2>
            <span className="font-mono text-xs font-semibold text-orange-600 dark:text-orange-400">
              {filteredStudents.length} registered
            </span>
          </div>

          <div className="relative mb-3">
            <Search
              className="w-4 h-4 text-orange-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={studentQuery}
              onChange={(e) => setStudentQuery(e.target.value)}
              placeholder="Search student by Roll ID or Name..."
              aria-label="Search student to select"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
            />
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800 max-h-72 overflow-y-auto flex-1">
            {filteredStudents.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No matching students found. Register a student in Member Management first.
              </div>
            ) : (
              filteredStudents.map((student) => {
                const selected = student.Student_ID === selectedStudentId;
                return (
                  <button
                    key={student.Student_ID}
                    type="button"
                    onClick={() => {
                      setSelectedStudentId(student.Student_ID);
                      setErrorBanner(null);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                      selected
                        ? 'bg-orange-50 dark:bg-orange-950/40'
                        : 'odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-900 dark:even:bg-slate-800/40 hover:bg-orange-50/60 dark:hover:bg-orange-950/25'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {student.Student_Name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        <span className="font-mono text-orange-600 dark:text-orange-400 font-semibold">
                          {student.Student_ID}
                        </span>{' '}
                        · {student.Department}
                      </p>
                    </div>
                    {selected && (
                      <UserCheck className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" aria-hidden="true" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Step 2: Select Book */}
        <section className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-gradient-to-br from-orange-500 to-amber-500 text-white text-xs font-bold flex items-center justify-center">
                2
              </span>
              Select Book
            </h2>
            <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              {books.filter((b) => b.Availability === 'Available').length} available
            </span>
          </div>

          <div className="relative mb-3">
            <Search
              className="w-4 h-4 text-orange-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={bookQuery}
              onChange={(e) => setBookQuery(e.target.value)}
              placeholder="Search book by Book ID, Title, or Author..."
              aria-label="Search book to select"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
            />
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800 max-h-72 overflow-y-auto flex-1">
            {filteredBooks.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No matching books found in catalog.
              </div>
            ) : (
              filteredBooks.map((book) => {
                const selected = book.Book_ID === selectedBookId;
                return (
                  <button
                    key={book.Book_ID}
                    type="button"
                    onClick={() => {
                      setSelectedBookId(book.Book_ID);
                      if (book.Availability !== 'Available') {
                        setErrorBanner('Book is currently unavailable');
                      } else {
                        setErrorBanner(null);
                      }
                    }}
                    className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                      selected
                        ? book.Availability === 'Issued'
                          ? 'bg-red-50 dark:bg-red-950/40'
                          : 'bg-orange-50 dark:bg-orange-950/40'
                        : 'odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-900 dark:even:bg-slate-800/40 hover:bg-orange-50/60 dark:hover:bg-orange-950/25'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {book.Title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        <span className="font-mono text-orange-600 dark:text-orange-400 font-semibold">
                          {book.Book_ID}
                        </span>{' '}
                        · {book.Author}
                      </p>
                    </div>
                    <StatusBadge status={book.Availability} />
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Step 3: Loan Details & Confirm */}
        <section className="lg:col-span-12 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
          <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
            <span className="w-6 h-6 rounded-full bg-gradient-to-br from-orange-500 to-amber-500 text-white text-xs font-bold flex items-center justify-center">
              3
            </span>
            Loan Schedule &amp; Confirmation
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Selected Student
              </p>
              <div className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm min-h-[42px] flex items-center">
                {selectedStudent ? (
                  <span className="truncate font-semibold text-slate-900 dark:text-white">
                    {selectedStudent.Student_ID} · {selectedStudent.Student_Name}
                  </span>
                ) : (
                  <span className="text-slate-400">None selected</span>
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Selected Book
              </p>
              <div
                className={`px-3.5 py-2.5 rounded-xl border text-sm min-h-[42px] flex items-center ${
                  isSelectedBookUnavailable
                    ? 'border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white'
                }`}
              >
                {selectedBook ? (
                  <span className="truncate font-semibold">
                    {selectedBook.Book_ID} · {selectedBook.Title}
                  </span>
                ) : (
                  <span className="text-slate-400">None selected</span>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="issue-date-input"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Issue Date
              </label>
              <div className="relative">
                <Calendar
                  className="w-4 h-4 text-orange-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="issue-date-input"
                  type="date"
                  required
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-sm text-slate-900 dark:text-white focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                Due Date (+{DEFAULT_LOAN_DAYS} days)
              </p>
              <div className="px-3.5 py-2.5 rounded-xl border border-orange-200 dark:border-orange-800/60 bg-orange-50 dark:bg-orange-950/35 font-mono tabular-nums text-sm font-bold text-orange-700 dark:text-orange-300">
                {formatDisplayDate(dueDate)}
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {isSelectedBookUnavailable ? (
                <span className="font-bold text-red-600 dark:text-red-400">
                  Book is currently unavailable — return it before re-issuing.
                </span>
              ) : (
                'Issuing updates both the transaction ledger and book availability atomically.'
              )}
            </div>
            <button
              type="submit"
              disabled={submitting || !selectedStudent || !selectedBook}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-sm font-bold shadow-md shadow-orange-500/25 hover:shadow-lg hover:-translate-y-0.5 transition-all disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <BookMarked className="w-4 h-4" />
              {submitting ? 'Issuing Book...' : 'Issue Book'}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
