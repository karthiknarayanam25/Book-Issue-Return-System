import React, { useMemo, useState } from 'react';
import { BookOpen, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { getReadableErrorMessage } from '../../firebase/firestoreError';
import { addBook, deleteBook, updateBook } from '../../services/libraryService';
import { FIELD_LIMITS, isValidId, sanitizeId } from '../../services/validation';
import { Book, UserAccount } from '../../types/library';

interface BooksPageProps {
  profile: UserAccount;
  books: Book[];
  loading: boolean;
}

export function BooksPage({ profile, books, loading }: BooksPageProps) {
  const toast = useToast();

  const [queryText, setQueryText] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<'All' | 'Available' | 'Issued'>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [bookId, setBookId] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [publisher, setPublisher] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Book | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filteredBooks = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return books.filter((b) => {
      if (availabilityFilter !== 'All' && b.Availability !== availabilityFilter) return false;
      if (!q) return true;
      return (
        b.Book_ID.toLowerCase().includes(q) ||
        b.Title.toLowerCase().includes(q) ||
        b.Author.toLowerCase().includes(q) ||
        b.Publisher.toLowerCase().includes(q)
      );
    });
  }, [books, queryText, availabilityFilter]);

  const openAddModal = () => {
    setEditingBook(null);
    setBookId('');
    setTitle('');
    setAuthor('');
    setPublisher('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (book: Book) => {
    setEditingBook(book);
    setBookId(book.Book_ID);
    setTitle(book.Title);
    setAuthor(book.Author);
    setPublisher(book.Publisher);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanId = sanitizeId(bookId);
    if (!editingBook && !isValidId(cleanId)) {
      setFormError('Book ID is required (letters, numbers, hyphens, or underscores only).');
      return;
    }
    if (!title.trim() || !author.trim() || !publisher.trim()) {
      setFormError('All fields (Title, Author, Publisher) are required.');
      return;
    }

    setSaving(true);
    try {
      if (editingBook) {
        await updateBook(
          editingBook.Book_ID,
          { Title: title, Author: author, Publisher: publisher },
          profile.email
        );
        toast.success(`Updated "${title.trim()}" (${editingBook.Book_ID}).`);
      } else {
        await addBook(
          { Book_ID: cleanId, Title: title, Author: author, Publisher: publisher },
          profile.email
        );
        toast.success(`Added "${title.trim()}" (${cleanId}) to the catalog.`);
      }
      setModalOpen(false);
    } catch (err) {
      const msg = getReadableErrorMessage(err);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleRequestDelete = (book: Book) => {
    if (book.Availability === 'Issued') {
      toast.error(
        `Cannot delete "${book.Title}" (${book.Book_ID}) because it is currently issued.`
      );
      return;
    }
    setDeleteTarget(book);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteBook(deleteTarget.Book_ID, profile.email);
      toast.success(`Deleted book ${deleteTarget.Book_ID} from catalog.`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(getReadableErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Manage the CSE library book catalog. Unique Book IDs prevent duplicate records.
        </p>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-sm font-bold shadow-md shadow-blue-500/25 hover:shadow-lg hover:-translate-y-0.5 transition-all whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add New Book
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-blue-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Filter by Book ID, title, author, or publisher..."
            aria-label="Filter books"
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div className="flex items-center gap-3">
          <label
            htmlFor="books-availability-filter"
            className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap"
          >
            Status:
          </label>
          <select
            id="books-availability-filter"
            value={availabilityFilter}
            onChange={(e) => setAvailabilityFilter(e.target.value as 'All' | 'Available' | 'Issued')}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
          >
            <option value="All">All Books ({books.length})</option>
            <option value="Available">
              Available ({books.filter((b) => b.Availability === 'Available').length})
            </option>
            <option value="Issued">
              Issued ({books.filter((b) => b.Availability === 'Issued').length})
            </option>
          </select>
        </div>
      </div>

      {/* Books Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filteredBooks.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-3">
              <BookOpen className="w-7 h-7" aria-hidden="true" />
            </div>
            <p className="text-base font-bold text-slate-900 dark:text-white mb-1">
              {books.length === 0 ? 'No books in the catalog yet' : 'No matching books found'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              {books.length === 0
                ? 'Click "Add New Book" to register your first textbook.'
                : 'Try adjusting your search keywords or availability filter.'}
            </p>
            {books.length === 0 && (
              <button
                type="button"
                onClick={openAddModal}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold shadow-md"
              >
                Add First Book
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-semibold">
                  <th className="py-3.5 px-6">Book ID</th>
                  <th className="py-3.5 px-4">Title</th>
                  <th className="py-3.5 px-4">Author</th>
                  <th className="py-3.5 px-4">Publisher</th>
                  <th className="py-3.5 px-4">Availability</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredBooks.map((book) => (
                  <tr
                    key={book.Book_ID}
                    className="odd:bg-white even:bg-slate-50/80 dark:odd:bg-slate-900 dark:even:bg-slate-800/40 hover:bg-blue-50/70 dark:hover:bg-blue-950/35 transition-colors"
                  >
                    <td className="py-3.5 px-6 font-mono tabular-nums text-xs font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                      {book.Book_ID}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white min-w-[220px]">
                      {book.Title}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{book.Author}</td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{book.Publisher}</td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={book.Availability} />
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(book)}
                          aria-label={`Edit ${book.Title}`}
                          title="Edit book"
                          className="p-2 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white dark:hover:bg-blue-600 dark:hover:text-white transition-all hover:scale-105"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRequestDelete(book)}
                          aria-label={`Delete ${book.Title}`}
                          title={
                            book.Availability === 'Issued'
                              ? 'Cannot delete an issued book'
                              : 'Delete book'
                          }
                          className={`p-2 rounded-xl transition-all ${
                            book.Availability === 'Issued'
                              ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 hover:bg-amber-100 hover:text-amber-700'
                              : 'bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white dark:hover:bg-red-600 dark:hover:text-white hover:scale-105'
                          }`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Book Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="book-modal-title"
        >
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex items-center justify-between">
              <h2 id="book-modal-title" className="font-heading text-lg font-bold">
                {editingBook ? `Edit Book (${editingBook.Book_ID})` : 'Add New Book'}
              </h2>
              <button
                type="button"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-white/80 hover:text-white rounded-lg hover:bg-white/15"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6">
              {formError && (
                <div
                  role="alert"
                  className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs text-red-900 dark:text-red-200"
                >
                  {formError}
                </div>
              )}

              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <label
                    htmlFor="book-id-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Book ID <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="book-id-input"
                    type="text"
                    required
                    disabled={Boolean(editingBook)}
                    maxLength={FIELD_LIMITS.ID_MAX}
                    value={bookId}
                    onChange={(e) => setBookId(e.target.value)}
                    placeholder="e.g., CSE-121"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm text-slate-900 dark:text-white disabled:opacity-60 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500"
                  />
                  {!editingBook && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Unique catalog code (letters, numbers, hyphens, underscores).
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="book-title-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="book-title-input"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.BOOK_TITLE_MAX}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Operating System Concepts"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="book-author-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Author <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="book-author-input"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.BOOK_AUTHOR_MAX}
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="e.g., Abraham Silberschatz"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="book-publisher-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Publisher <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="book-publisher-input"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.BOOK_PUBLISHER_MAX}
                    value={publisher}
                    onChange={(e) => setPublisher(e.target.value)}
                    placeholder="e.g., Wiley"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-blue-500"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-sm font-bold shadow-md disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : editingBook ? 'Save Changes' : 'Add Book'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Book from Catalog"
        description={
          deleteTarget
            ? `Are you sure you want to permanently remove "${deleteTarget.Title}" (${deleteTarget.Book_ID})? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Book"
        destructive
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
