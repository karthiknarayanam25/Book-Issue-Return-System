import React, { useState } from 'react';
import {
  ArrowLeftRight,
  BookMarked,
  BookOpen,
  FileBarChart2,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { AppRoute, UserAccount } from '../types/library';
import { MODULE_THEMES } from './moduleThemes';

interface NavItem {
  id: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

interface LayoutProps {
  profile: UserAccount;
  currentRoute: AppRoute;
  allowedRoutes: AppRoute[];
  pendingRequestsCount: number;
  overdueCount: number;
  onNavigate: (route: AppRoute) => void;
  onLogout: () => Promise<void>;
  children: React.ReactNode;
}

const ROUTE_ICONS: Record<AppRoute, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  search: Search,
  books: BookOpen,
  members: Users,
  issue: BookMarked,
  requests: Inbox,
  return: ArrowLeftRight,
  reports: FileBarChart2,
  users: ShieldCheck,
};

const ROLE_DISPLAY: Record<UserAccount['role'], string> = {
  admin: 'Administrator',
  librarian: 'Librarian',
  student: 'Student',
};

export function Layout({
  profile,
  currentRoute,
  allowedRoutes,
  pendingRequestsCount,
  overdueCount,
  onNavigate,
  onLogout,
  children,
}: LayoutProps) {
  const { isDark, toggleTheme } = useTheme();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const activeTheme = MODULE_THEMES[currentRoute];
  const ActiveIcon = ROUTE_ICONS[currentRoute];

  const navItems: NavItem[] = allowedRoutes.map((routeId) => ({
    id: routeId,
    label: MODULE_THEMES[routeId].label,
    icon: ROUTE_ICONS[routeId],
    badgeCount:
      routeId === 'requests' && pendingRequestsCount > 0
        ? pendingRequestsCount
        : routeId === 'return' && overdueCount > 0
          ? overdueCount
          : undefined,
  }));

  const handleNavClick = (route: AppRoute) => {
    onNavigate(route);
    setMobileNavOpen(false);
  };

  const handleLogoutClick = async () => {
    setSigningOut(true);
    try {
      await onLogout();
    } finally {
      setSigningOut(false);
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-gradient-to-b from-indigo-700 via-purple-700 to-fuchsia-700 dark:from-slate-900 dark:via-indigo-950 dark:to-purple-950 text-white shadow-xl">
      {/* Brand Header */}
      <div className="px-5 py-5 border-b border-white/15 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 via-pink-500 to-purple-600 text-white flex items-center justify-center shrink-0 shadow-lg ring-2 ring-white/25">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="font-heading text-base font-bold tracking-tight text-white leading-tight truncate">
              Book Issue Return
            </p>
            <p className="text-[11px] font-medium text-indigo-100/90 truncate">
              VVITU CSE Library
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/15 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav aria-label="Primary library navigation" className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentRoute === item.id;
          const itemTheme = MODULE_THEMES[item.id];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 whitespace-nowrap ${
                isActive
                  ? `${itemTheme.sidebarActive} translate-x-0.5`
                  : 'text-white/85 hover:bg-white/12 hover:text-white hover:translate-x-0.5'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    isActive ? 'bg-white/25 text-white' : itemTheme.sidebarIconBg
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="truncate">{item.label}</span>
              </span>
              {item.badgeCount !== undefined && (
                <span
                  className={`font-mono tabular-nums text-[11px] font-bold px-2 py-0.5 rounded-full shadow-sm ${
                    item.id === 'return'
                      ? 'bg-red-500 text-white'
                      : 'bg-amber-400 text-slate-950'
                  }`}
                >
                  {item.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Signed-in Profile Card */}
      <div className="p-4 border-t border-white/15 bg-black/15">
        <div className="mb-3">
          <p className="text-sm font-bold text-white truncate">{profile.name}</p>
          <p className="text-xs text-indigo-100/80 truncate">{profile.email}</p>
          <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold text-amber-200">
            <span>{ROLE_DISPLAY[profile.role]}</span>
            {profile.studentId && <span className="font-mono">· {profile.studentId}</span>}
          </div>
        </div>
        <button
          type="button"
          disabled={signingOut}
          onClick={handleLogoutClick}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold text-white transition-colors disabled:opacity-60"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          {signingOut ? 'Signing out...' : 'Sign Out'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs"
            aria-hidden="true"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-68 max-w-[84vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Vibrant Gradient Hero / Top Header */}
        <header
          className={`no-print sticky top-0 z-30 bg-gradient-to-r ${activeTheme.heroGradient} text-white shadow-md`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 -ml-2 rounded-xl bg-white/15 text-white hover:bg-white/25 transition-colors"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="hidden sm:flex w-10 h-10 rounded-xl bg-white/20 backdrop-blur-xs items-center justify-center shrink-0 ring-1 ring-white/30">
                <ActiveIcon className="w-5 h-5 text-white" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="font-heading text-lg sm:text-2xl font-bold text-white leading-tight truncate">
                  {activeTheme.title}
                </h1>
                <p className="hidden md:block text-xs text-white/85 truncate mt-0.5">
                  {activeTheme.subtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="p-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors ring-1 ring-white/20"
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <div className="hidden md:block text-right px-2">
                <p className="text-xs font-bold text-white leading-tight">{profile.name}</p>
                <p className="text-[11px] text-white/80">{ROLE_DISPLAY[profile.role]}</p>
              </div>

              <button
                type="button"
                disabled={signingOut}
                onClick={handleLogoutClick}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-slate-900 text-xs font-bold shadow-sm hover:bg-slate-100 transition-all hover:-translate-y-0.5 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </div>
        </header>

        {/* Page Viewport */}
        <main
          key={currentRoute}
          className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-8 animate-fade-in"
        >
          {children}
        </main>

        {/* Institutional Footer */}
        <footer className="border-t border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs px-4 sm:px-8 py-4 mt-auto">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
            <p className="font-semibold text-slate-800 dark:text-slate-200">
              Vasireddy Venkatadri International Technological University - Dept. of CSE
            </p>
            <p className="font-medium bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-indigo-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent">
              Book Issue Return System
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
