import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Users, X } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useToast } from '../../context/ToastContext';
import { getReadableErrorMessage } from '../../firebase/firestoreError';
import { addStudent, deleteStudent, updateStudent, updateUserAccount } from '../../services/libraryService';
import { FIELD_LIMITS, isValidEmail, isValidId, sanitizeId } from '../../services/validation';
import { DEPARTMENTS, Student, Transaction, UserAccount } from '../../types/library';

interface MembersPageProps {
  profile: UserAccount;
  students: Student[];
  transactions: Transaction[];
  users: UserAccount[];
  loading: boolean;
}

export function MembersPage({ profile, students, transactions, users, loading }: MembersPageProps) {
  const toast = useToast();

  const [queryText, setQueryText] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [studentId, setStudentId] = useState('');
  const [studentName, setStudentName] = useState('');
  const [department, setDepartment] = useState<string>(DEPARTMENTS[0]);
  const [email, setEmail] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [linkingUid, setLinkingUid] = useState<string | null>(null);

  const unlinkedStudentUsers = useMemo(
    () => users.filter((u) => u.role === 'student' && !u.studentId && u.active),
    [users]
  );

  const handleLinkUserToStudent = async (user: UserAccount, targetStudentId: string) => {
    if (!targetStudentId) return;
    setLinkingUid(user.uid);
    try {
      await updateUserAccount(user.uid, { studentId: targetStudentId }, profile.email);
      toast.success(`Linked ${user.name} (${user.email}) to student ${targetStudentId}.`);
    } catch (err) {
      toast.error(getReadableErrorMessage(err));
    } finally {
      setLinkingUid(null);
    }
  };

  const activeLoansByStudent = useMemo(() => {
    const counts = new Map<string, number>();
    transactions.forEach((tx) => {
      if (tx.Status === 'Issued') {
        counts.set(tx.Student_ID, (counts.get(tx.Student_ID) || 0) + 1);
      }
    });
    return counts;
  }, [transactions]);

  const departmentOptions = useMemo(() => {
    const set = new Set<string>(DEPARTMENTS);
    students.forEach((s) => {
      if (s.Department) set.add(s.Department);
    });
    return Array.from(set);
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return students.filter((s) => {
      if (deptFilter !== 'All' && s.Department !== deptFilter) return false;
      if (!q) return true;
      return (
        s.Student_ID.toLowerCase().includes(q) ||
        s.Student_Name.toLowerCase().includes(q) ||
        s.Department.toLowerCase().includes(q) ||
        s.Email.toLowerCase().includes(q)
      );
    });
  }, [students, queryText, deptFilter]);

  const openAddModal = () => {
    setEditingStudent(null);
    setStudentId('');
    setStudentName('');
    setDepartment(DEPARTMENTS[0]);
    setEmail('');
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (student: Student) => {
    setEditingStudent(student);
    setStudentId(student.Student_ID);
    setStudentName(student.Student_Name);
    setDepartment(student.Department);
    setEmail(student.Email);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanId = sanitizeId(studentId);
    if (!editingStudent && !isValidId(cleanId)) {
      setFormError('Student ID is required (letters, numbers, hyphens, or underscores only).');
      return;
    }
    if (!studentName.trim() || !department.trim()) {
      setFormError('Student Name and Department are required.');
      return;
    }
    if (!isValidEmail(email)) {
      setFormError('Please enter a valid email address.');
      return;
    }

    setSaving(true);
    try {
      if (editingStudent) {
        await updateStudent(
          editingStudent.Student_ID,
          { Student_Name: studentName, Department: department, Email: email },
          profile.email
        );
        toast.success(`Updated student ${editingStudent.Student_ID} (${studentName.trim()}).`);
      } else {
        await addStudent(
          {
            Student_ID: cleanId,
            Student_Name: studentName,
            Department: department,
            Email: email,
          },
          profile.email
        );
        toast.success(`Registered student ${cleanId} (${studentName.trim()}).`);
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

  const handleRequestDelete = (student: Student) => {
    const activeLoans = activeLoansByStudent.get(student.Student_ID) || 0;
    if (activeLoans > 0) {
      toast.error(
        `Cannot delete ${student.Student_Name} (${student.Student_ID}) because they currently have ${activeLoans} unreturned book(s).`
      );
      return;
    }
    setDeleteTarget(student);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteStudent(deleteTarget.Student_ID, profile.email);
      toast.success(`Removed student ${deleteTarget.Student_ID}.`);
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
          Register students to enable borrowing. When a student signs in with their registered email,
          their account links automatically.
        </p>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white text-sm font-bold shadow-md shadow-emerald-500/25 hover:shadow-lg hover:-translate-y-0.5 transition-all whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Register Student
        </button>
      </div>

      {/* Unlinked Student Accounts Bar */}
      {unlinkedStudentUsers.length > 0 && (
        <section className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-2xl p-4 space-y-3">
          <div>
            <h2 className="text-sm font-bold text-amber-950 dark:text-amber-200">
              Unlinked Student Accounts ({unlinkedStudentUsers.length})
            </h2>
            <p className="text-xs text-amber-900 dark:text-amber-300/90 mt-0.5">
              These signed-in student accounts can currently only view the Search Catalog. Select a
              Student ID to link them immediately.
            </p>
          </div>
          <div className="divide-y divide-amber-200/70 dark:divide-amber-800/50 bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/60 rounded-xl overflow-hidden">
            {unlinkedStudentUsers.map((u) => (
              <div
                key={u.uid}
                className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-white">{u.name}</p>
                  <p className="font-mono text-slate-500 dark:text-slate-400 truncate">{u.email}</p>
                </div>
                <select
                  defaultValue=""
                  disabled={linkingUid === u.uid}
                  aria-label={`Link ${u.name} to a Student ID`}
                  onChange={(e) => handleLinkUserToStudent(u, e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="">Select Student ID to link...</option>
                  {students.map((st) => (
                    <option key={st.Student_ID} value={st.Student_ID}>
                      {st.Student_ID} · {st.Student_Name}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-emerald-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search by Student ID, name, or email..."
            aria-label="Search students"
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <div className="flex items-center gap-3">
          <label
            htmlFor="members-dept-filter"
            className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap"
          >
            Department:
          </label>
          <select
            id="members-dept-filter"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
          >
            <option value="All">All Departments ({students.length})</option>
            {departmentOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
              <Users className="w-7 h-7" aria-hidden="true" />
            </div>
            <p className="text-base font-bold text-slate-900 dark:text-white mb-1">
              {students.length === 0 ? 'No students registered yet' : 'No matching students found'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              {students.length === 0
                ? 'Register student members so librarians can issue books to them.'
                : 'Try searching by a different roll number, name, or department.'}
            </p>
            {students.length === 0 && (
              <button
                type="button"
                onClick={openAddModal}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 text-white text-xs font-bold shadow-md"
              >
                Register First Student
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-gradient-to-r from-emerald-600 to-green-600 text-white text-xs font-semibold">
                  <th className="py-3.5 px-6">Student ID</th>
                  <th className="py-3.5 px-4">Student Name</th>
                  <th className="py-3.5 px-4">Department</th>
                  <th className="py-3.5 px-4">Email</th>
                  <th className="py-3.5 px-4 text-right">Active Loans</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredStudents.map((student) => {
                  const activeLoans = activeLoansByStudent.get(student.Student_ID) || 0;
                  return (
                    <tr
                      key={student.Student_ID}
                      className="odd:bg-white even:bg-slate-50/80 dark:odd:bg-slate-900 dark:even:bg-slate-800/40 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/35 transition-colors"
                    >
                      <td className="py-3.5 px-6 font-mono tabular-nums text-xs font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        {student.Student_ID}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                        {student.Student_Name}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 text-xs font-semibold">
                          {student.Department}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 font-mono text-xs">
                        {student.Email}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs">
                        <span
                          className={
                            activeLoans > 0
                              ? 'inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200 font-bold'
                              : 'text-slate-400 dark:text-slate-500'
                          }
                        >
                          {activeLoans}
                        </span>
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(student)}
                            aria-label={`Edit ${student.Student_Name}`}
                            title="Edit student"
                            className="p-2 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white dark:hover:bg-blue-600 dark:hover:text-white transition-all hover:scale-105"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRequestDelete(student)}
                            aria-label={`Delete ${student.Student_Name}`}
                            title={
                              activeLoans > 0
                                ? 'Cannot delete a student with unreturned books'
                                : 'Delete student'
                            }
                            className={`p-2 rounded-xl transition-all ${
                              activeLoans > 0
                                ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 hover:bg-amber-100 hover:text-amber-700'
                                : 'bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white dark:hover:bg-red-600 dark:hover:text-white hover:scale-105'
                            }`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Student Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="student-modal-title"
        >
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-emerald-600 to-green-600 text-white flex items-center justify-between">
              <h2 id="student-modal-title" className="font-heading text-lg font-bold">
                {editingStudent ? `Edit Student (${editingStudent.Student_ID})` : 'Register New Student'}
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
                    htmlFor="student-id-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Student ID / Roll Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="student-id-input"
                    type="text"
                    required
                    disabled={Boolean(editingStudent)}
                    maxLength={FIELD_LIMITS.ID_MAX}
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    placeholder="e.g., 22BQ1A0525"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm text-slate-900 dark:text-white disabled:opacity-60 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="student-name-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Student Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="student-name-input"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.STUDENT_NAME_MAX}
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="e.g., Kiran Kumar"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="student-dept-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Department <span className="text-red-500">*</span>
                  </label>
                  <select
                    id="student-dept-input"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-emerald-500"
                  >
                    {departmentOptions.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="student-email-input"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="student-email-input"
                    type="email"
                    required
                    maxLength={FIELD_LIMITS.EMAIL_MAX}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g., kiran.kumar@vvitu.edu.in"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-emerald-500"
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
                    className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white text-sm font-bold shadow-md disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : editingStudent ? 'Save Changes' : 'Register Student'}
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
        title="Delete Student Member"
        description={
          deleteTarget
            ? `Are you sure you want to remove ${deleteTarget.Student_Name} (${deleteTarget.Student_ID}) from the library member directory?`
            : ''
        }
        confirmLabel="Delete Student"
        destructive
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
