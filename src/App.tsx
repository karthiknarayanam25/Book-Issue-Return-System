/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, BookOpen, LogOut, MailCheck, RefreshCw } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider, useToast } from './context/ToastContext';
import { getReadableErrorMessage } from './firebase/firestoreError';
import { LoginPage } from './modules/auth/LoginPage';
import { BooksPage } from './modules/books/BooksPage';
import { DashboardPage } from './modules/dashboard/DashboardPage';
import { IssuePage } from './modules/issue/IssuePage';
import { RequestsPage } from './modules/issue/RequestsPage';
import { MembersPage } from './modules/members/MembersPage';
import { UsersPage } from './modules/members/UsersPage';
import { ReportsPage } from './modules/reports/ReportsPage';
import { ReturnPage } from './modules/return/ReturnPage';
import { SearchPage } from './modules/search/SearchPage';
import {
  subscribeActivityLog,
  subscribeAllRequests,
  subscribeBooks,
  subscribeMyRequests,
  subscribeMyStudentRecord,
  subscribeMyTransactions,
  subscribeRoleAssignments,
  subscribeStudents,
  subscribeTransactions,
  subscribeUsers,
} from './services/libraryService';
import { isOverdue } from './services/validation';
import {
  ActivityLogEntry,
  AppRoute,
  Book,
  BookRequest,
  RoleAssignment,
  Student,
  Transaction,
  UserAccount,
} from './types/library';

/**
 * Computes strictly allowed navigation routes for the authenticated user's role.
 * Unlinked students can ONLY access the Search page until an Admin/Librarian links them.
 */
function getAllowedRoutes(profile: UserAccount): AppRoute[] {
  if (profile.role === 'admin') {
    return ['dashboard', 'search', 'books', 'members', 'issue', 'requests', 'return', 'reports', 'users'];
  }
  if (profile.role === 'librarian') {
    return ['dashboard', 'search', 'books', 'members', 'issue', 'requests', 'return', 'reports'];
  }
  if (!profile.studentId) {
    return ['search'];
  }
  return ['dashboard', 'search'];
}

function LibraryWorkspace({ profile }: { profile: UserAccount }) {
  const { logout } = useAuth();
  const toast = useToast();

  const allowedRoutes = useMemo(() => getAllowedRoutes(profile), [profile]);
  const [currentRoute, setCurrentRoute] = useState<AppRoute>(() => allowedRoutes[0]);

  const [books, setBooks] = useState<Book[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [requests, setRequests] = useState<BookRequest[]>([]);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [roleAssignments, setRoleAssignments] = useState<RoleAssignment[]>([]);
  const [activityLog, setActivityLog] = useState<ActivityLogEntry[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);

  // Guard every route whenever role or student link status changes
  useEffect(() => {
    if (!allowedRoutes.includes(currentRoute)) {
      setCurrentRoute(allowedRoutes[0]);
    }
  }, [allowedRoutes, currentRoute]);

  // Attach live onSnapshot listeners strictly matching user's RBAC permissions
  useEffect(() => {
    setDataLoading(true);
    setDataError(null);

    const unsubscribers: Array<() => void> = [];
    const onListenerError = (err: Error) => {
      const msg = getReadableErrorMessage(err);
      setDataError(msg);
      toast.error(msg);
      setDataLoading(false);
    };

    unsubscribers.push(
      subscribeBooks(
        (list) => {
          setBooks(list);
          setDataLoading(false);
        },
        onListenerError
      )
    );

    const isStaff = profile.role === 'admin' || profile.role === 'librarian';

    if (isStaff) {
      unsubscribers.push(subscribeStudents(setStudents, onListenerError));
      unsubscribers.push(subscribeTransactions(setTransactions, onListenerError));
      unsubscribers.push(subscribeAllRequests(setRequests, onListenerError));
      unsubscribers.push(subscribeUsers(setUsers, onListenerError));

      if (profile.role === 'admin') {
        unsubscribers.push(subscribeRoleAssignments(setRoleAssignments, onListenerError));
        unsubscribers.push(subscribeActivityLog(setActivityLog, onListenerError));
      } else {
        setRoleAssignments([]);
        setActivityLog([]);
      }
    } else {
      setUsers([]);
      setRoleAssignments([]);
      setActivityLog([]);

      unsubscribers.push(
        subscribeMyStudentRecord(
          profile.email,
          (st) => setStudents(st ? [st] : []),
          onListenerError
        )
      );
      unsubscribers.push(subscribeMyTransactions(profile.email, setTransactions, onListenerError));
      unsubscribers.push(subscribeMyRequests(profile.uid, setRequests, onListenerError));
    }

    return () => {
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [profile.uid, profile.role, profile.email, profile.studentId, toast]);

  const safeNavigate = (route: AppRoute) => {
    if (!allowedRoutes.includes(route)) {
      toast.error('You do not have permission to access that section.');
      return;
    }
    setCurrentRoute(route);
  };

  const pendingRequestsCount = useMemo(
    () => requests.filter((r) => r.Status === 'Pending').length,
    [requests]
  );

  const overdueCount = useMemo(
    () => transactions.filter((t) => isOverdue(t.Due_Date, t.Status)).length,
    [transactions]
  );

  const renderPage = () => {
    const activeRoute = allowedRoutes.includes(currentRoute) ? currentRoute : allowedRoutes[0];

    switch (activeRoute) {
      case 'dashboard':
        return (
          <DashboardPage
            profile={profile}
            books={books}
            students={students}
            transactions={transactions}
            requests={requests}
            loading={dataLoading}
            onNavigate={safeNavigate}
          />
        );
      case 'search':
        return (
          <SearchPage
            profile={profile}
            books={books}
            myRequests={requests}
            loading={dataLoading}
          />
        );
      case 'books':
        return <BooksPage profile={profile} books={books} loading={dataLoading} />;
      case 'members':
        return (
          <MembersPage
            profile={profile}
            students={students}
            transactions={transactions}
            users={users}
            loading={dataLoading}
          />
        );
      case 'issue':
        return <IssuePage profile={profile} books={books} students={students} />;
      case 'requests':
        return (
          <RequestsPage
            profile={profile}
            requests={requests}
            books={books}
            students={students}
            loading={dataLoading}
          />
        );
      case 'return':
        return (
          <ReturnPage
            profile={profile}
            books={books}
            students={students}
            transactions={transactions}
            loading={dataLoading}
          />
        );
      case 'reports':
        return (
          <ReportsPage
            books={books}
            students={students}
            transactions={transactions}
            loading={dataLoading}
          />
        );
      case 'users':
        return (
          <UsersPage
            profile={profile}
            users={users}
            students={students}
            roleAssignments={roleAssignments}
            activityLog={activityLog}
            loading={dataLoading}
          />
        );
      default:
        return (
          <SearchPage
            profile={profile}
            books={books}
            myRequests={requests}
            loading={dataLoading}
          />
        );
    }
  };

  return (
    <Layout
      profile={profile}
      currentRoute={allowedRoutes.includes(currentRoute) ? currentRoute : allowedRoutes[0]}
      allowedRoutes={allowedRoutes}
      pendingRequestsCount={pendingRequestsCount}
      overdueCount={overdueCount}
      onNavigate={safeNavigate}
      onLogout={logout}
    >
      {dataError && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 p-4 rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-sm text-red-900 dark:text-red-200"
        >
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-bold">Database synchronization error</p>
            <p className="text-xs text-red-800 dark:text-red-300 mt-0.5">{dataError}</p>
          </div>
        </div>
      )}
      {renderPage()}
    </Layout>
  );
}

function AuthenticatedShell() {
  const {
    firebaseUser,
    profile,
    loading,
    needsEmailVerification,
    resendVerification,
    refreshVerificationStatus,
    logout,
  } = useAuth();
  const toast = useToast();
  const [resending, setResending] = useState(false);
  const [checking, setChecking] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 dark:from-slate-950 dark:via-indigo-950 dark:to-purple-950 flex flex-col items-center justify-center p-6 text-white">
        <div className="w-16 h-16 rounded-3xl bg-white/20 backdrop-blur-md flex items-center justify-center mb-4 shadow-xl ring-2 ring-white/30">
          <BookOpen className="w-8 h-8 animate-pulse" />
        </div>
        <p className="font-heading text-xl font-bold">Book Issue Return System</p>
        <p className="text-xs text-white/85 mt-1">Connecting to Firestore library records...</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return <LoginPage />;
  }

  if (needsEmailVerification) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 dark:from-slate-950 dark:via-indigo-950 dark:to-purple-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-white/30 dark:border-slate-800 rounded-3xl p-8 text-center shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-600 text-white flex items-center justify-center mx-auto mb-4 shadow-lg">
            <MailCheck className="w-7 h-7" />
          </div>
          <h1 className="font-heading text-2xl font-bold text-slate-900 dark:text-white mb-2">
            Verify Your Email Address
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
            A verification link has been sent to{' '}
            <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
              {firebaseUser.email}
            </span>
            . Please verify your email to access the library system.
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              disabled={checking}
              onClick={async () => {
                setChecking(true);
                try {
                  await refreshVerificationStatus();
                } finally {
                  setChecking(false);
                }
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 text-white text-sm font-bold shadow-md hover:-translate-y-0.5 transition-all"
            >
              <RefreshCw className="w-4 h-4" />
              {checking ? 'Checking...' : "I've Verified — Continue"}
            </button>
            <button
              type="button"
              disabled={resending}
              onClick={async () => {
                setResending(true);
                try {
                  await resendVerification();
                  toast.success('Verification email resent.');
                } catch (err) {
                  toast.error(getReadableErrorMessage(err));
                } finally {
                  setResending(false);
                }
              }}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {resending ? 'Sending...' : 'Resend Verification Email'}
            </button>
            <button
              type="button"
              onClick={logout}
              className="w-full px-4 py-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return <LoginPage />;
  }

  if (!profile.active) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-600 via-rose-600 to-pink-600 dark:from-slate-950 dark:via-red-950 dark:to-rose-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-white/30 dark:border-slate-800 rounded-3xl p-8 text-center shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 text-white flex items-center justify-center mx-auto mb-4 shadow-lg">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h1 className="font-heading text-2xl font-bold text-slate-900 dark:text-white mb-2">
            Account Disabled
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
            Your library portal account (<span className="font-mono font-semibold">{profile.email}</span>) has
            been disabled by the Administrator. Please contact the CSE Department Library desk.
          </p>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 text-white text-sm font-bold shadow-md hover:-translate-y-0.5 transition-all"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return <LibraryWorkspace profile={profile} />;
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <AuthenticatedShell />
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
