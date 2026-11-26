import React, { useMemo, useState } from 'react';
import { History, Search, Trash2, UserPlus } from 'lucide-react';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../context/ToastContext';
import { getReadableErrorMessage } from '../../firebase/firestoreError';
import {
  assignRoleByEmail,
  deleteRoleAssignment,
  updateUserAccount,
} from '../../services/libraryService';
import { isValidEmail } from '../../services/validation';
import {
  ActivityLogEntry,
  RoleAssignment,
  Student,
  UserAccount,
  UserRole,
} from '../../types/library';

interface UsersPageProps {
  profile: UserAccount;
  users: UserAccount[];
  students: Student[];
  roleAssignments: RoleAssignment[];
  activityLog: ActivityLogEntry[];
  loading: boolean;
}

export function UsersPage({
  profile,
  users,
  students,
  roleAssignments,
  activityLog,
  loading,
}: UsersPageProps) {
  const toast = useToast();

  const [activeTab, setActiveTab] = useState<'users' | 'activity'>('users');
  const [assignEmail, setAssignEmail] = useState('');
  const [assignRole, setAssignRole] = useState<UserRole>('librarian');
  const [assigning, setAssigning] = useState(false);

  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [logSearch, setLogSearch] = useState('');

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return activityLog;
    return activityLog.filter(
      (entry) =>
        entry.user.toLowerCase().includes(q) || entry.action.toLowerCase().includes(q)
    );
  }, [activityLog, logSearch]);

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidEmail(assignEmail)) {
      toast.error('Please enter a valid email address.');
      return;
    }

    setAssigning(true);
    try {
      const res = await assignRoleByEmail(
        { email: assignEmail, role: assignRole },
        profile.uid,
        profile.email
      );
      if (res.updatedExistingUser) {
        toast.success(`Updated existing account ${assignEmail.trim()} to ${assignRole}.`);
      } else {
        toast.success(
          `Pre-assigned ${assignRole} role to ${assignEmail.trim()}. It will apply automatically on their first sign-in.`
        );
      }
      setAssignEmail('');
    } catch (err) {
      toast.error(getReadableErrorMessage(err));
    } finally {
      setAssigning(false);
    }
  };

  const handleRoleChange = async (user: UserAccount, newRole: UserRole) => {
    if (user.uid === profile.uid && newRole !== 'admin') {
      toast.error('You cannot demote your own Administrator account.');
      return;
    }
    setUpdatingUid(user.uid);
    try {
      await updateUserAccount(user.uid, { role: newRole }, profile.email);
      toast.success(`Changed ${user.name}'s role to ${newRole}.`);
    } catch (err) {
      toast.error(getReadableErrorMessage(err));
    } finally {
      setUpdatingUid(null);
    }
  };

  const handleToggleActive = async (user: UserAccount) => {
    if (user.uid === profile.uid) {
      toast.error('You cannot disable your own active Administrator account.');
      return;
    }
    setUpdatingUid(user.uid);
    try {
      await updateUserAccount(user.uid, { active: !user.active }, profile.email);
      toast.success(
        user.active
          ? `Disabled account for ${user.email}.`
          : `Re-enabled account for ${user.email}.`
      );
    } catch (err) {
      toast.error(getReadableErrorMessage(err));
    } finally {
      setUpdatingUid(null);
    }
  };

  const handleLinkStudent = async (user: UserAccount, studentId: string) => {
    setUpdatingUid(user.uid);
    try {
      await updateUserAccount(user.uid, { studentId }, profile.email);
      toast.success(
        studentId
          ? `Linked ${user.name} to student record ${studentId}.`
          : `Unlinked student record from ${user.name}.`
      );
    } catch (err) {
      toast.error(getReadableErrorMessage(err));
    } finally {
      setUpdatingUid(null);
    }
  };

  const handleDeleteAssignment = async (assignment: RoleAssignment) => {
    try {
      await deleteRoleAssignment(assignment.id, profile.email);
      toast.info(`Removed pre-assignment for ${assignment.email}.`);
    } catch (err) {
      toast.error(getReadableErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Assign librarian accounts by email, link student profiles, enable or disable access, and
          inspect the audit trail.
        </p>

        <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 self-start shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
              activeTab === 'users'
                ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Users &amp; Roles ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('activity')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
              activeTab === 'activity'
                ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Activity Log ({activityLog.length})
          </button>
        </div>
      </div>

      {activeTab === 'users' ? (
        <>
          {/* Assign Librarian / Role by Email */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white mb-1">
              Assign Role by Email
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Promote an existing user immediately or pre-assign a Librarian/Admin role before their
              first login.
            </p>

            <form onSubmit={handleAssignSubmit} className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                required
                value={assignEmail}
                onChange={(e) => setAssignEmail(e.target.value)}
                placeholder="librarian@vvitu.edu.in"
                aria-label="Email address to assign role"
                className="flex-1 max-w-md px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-red-500 focus:ring-2 focus:ring-red-500/20"
              />
              <select
                value={assignRole}
                onChange={(e) => setAssignRole(e.target.value as UserRole)}
                aria-label="Role to assign"
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-red-500"
              >
                <option value="librarian">Librarian</option>
                <option value="admin">Administrator</option>
                <option value="student">Student</option>
              </select>
              <button
                type="submit"
                disabled={assigning}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white text-sm font-bold shadow-md shadow-red-500/25 hover:shadow-lg hover:-translate-y-0.5 transition-all disabled:opacity-50 whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                {assigning ? 'Assigning...' : 'Assign Role'}
              </button>
            </form>

            {roleAssignments.length > 0 && (
              <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                  Pending Pre-Assigned Emails (applied on first sign-in)
                </p>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {roleAssignments.map((item) => (
                    <div
                      key={item.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs bg-slate-50/70 dark:bg-slate-800/40"
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-slate-900 dark:text-white font-semibold">
                          {item.email}
                        </span>
                        <span className="mx-2 text-slate-400">·</span>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-300 capitalize font-bold">
                          {item.role}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAssignment(item)}
                        aria-label={`Remove pre-assignment for ${item.email}`}
                        className="p-1.5 rounded-lg bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Registered Accounts Table */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white">
                Registered Accounts
              </h2>
            </div>

            {loading ? (
              <div className="p-8 space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-12 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-gradient-to-r from-red-600 to-rose-600 text-white text-xs font-semibold">
                      <th className="py-3.5 px-6">User</th>
                      <th className="py-3.5 px-4">Role</th>
                      <th className="py-3.5 px-4">Linked Student</th>
                      <th className="py-3.5 px-4">Account Status</th>
                      <th className="py-3.5 px-6 text-right">Access Control</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {users.map((u) => {
                      const isSelf = u.uid === profile.uid;
                      const busy = updatingUid === u.uid;

                      return (
                        <tr
                          key={u.uid}
                          className="odd:bg-white even:bg-slate-50/80 dark:odd:bg-slate-900 dark:even:bg-slate-800/40 hover:bg-red-50/60 dark:hover:bg-red-950/30 transition-colors"
                        >
                          <td className="py-3.5 px-6">
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {u.name}{' '}
                              {isSelf && (
                                <span className="text-xs font-semibold text-red-600 dark:text-red-400">
                                  (You)
                                </span>
                              )}
                            </p>
                            <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                              {u.email}
                            </p>
                          </td>
                          <td className="py-3.5 px-4">
                            <select
                              value={u.role}
                              disabled={busy || isSelf}
                              aria-label={`Role for ${u.name}`}
                              onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white disabled:opacity-60 focus:outline-none focus:border-red-500"
                            >
                              <option value="admin">Administrator</option>
                              <option value="librarian">Librarian</option>
                              <option value="student">Student</option>
                            </select>
                          </td>
                          <td className="py-3.5 px-4">
                            {u.role === 'student' ? (
                              <select
                                value={u.studentId}
                                disabled={busy}
                                aria-label={`Linked student record for ${u.name}`}
                                onChange={(e) => handleLinkStudent(u, e.target.value)}
                                className="max-w-[220px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white disabled:opacity-60 focus:outline-none focus:border-red-500"
                              >
                                <option value="">— Unlinked (Search only) —</option>
                                {students.map((st) => (
                                  <option key={st.Student_ID} value={st.Student_ID}>
                                    {st.Student_ID} · {st.Student_Name}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className="text-xs text-slate-400">Staff account</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <StatusBadge status={u.active ? 'Active' : 'Disabled'} />
                          </td>
                          <td className="py-3.5 px-6 text-right whitespace-nowrap">
                            <button
                              type="button"
                              disabled={busy || isSelf}
                              onClick={() => handleToggleActive(u)}
                              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all disabled:opacity-40 ${
                                u.active
                                  ? 'bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white'
                                  : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-600 hover:text-white'
                              }`}
                            >
                              {u.active ? 'Disable' : 'Enable'}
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
        </>
      ) : (
        /* System Activity Log Tab */
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-red-600 dark:text-red-400" aria-hidden="true" />
              <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white">
                System Activity Log
              </h2>
            </div>
            <div className="relative w-full sm:w-72">
              <Search
                className="w-4 h-4 text-red-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="Filter by user or action..."
                aria-label="Filter activity log"
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:border-red-500"
              />
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              No activity log entries recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-gradient-to-r from-red-600 to-rose-600 text-white text-xs font-semibold">
                    <th className="py-3.5 px-6">Timestamp</th>
                    <th className="py-3.5 px-4">User</th>
                    <th className="py-3.5 px-6">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredLogs.map((entry) => (
                    <tr
                      key={entry.id}
                      className="odd:bg-white even:bg-slate-50/80 dark:odd:bg-slate-900 dark:even:bg-slate-800/40 hover:bg-red-50/60 dark:hover:bg-red-950/30 transition-colors"
                    >
                      <td className="py-3 px-6 font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {entry.timestamp
                          ? entry.timestamp.toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })
                          : 'Just now'}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {entry.user}
                      </td>
                      <td className="py-3 px-6 text-xs text-slate-600 dark:text-slate-300">
                        {entry.action}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
