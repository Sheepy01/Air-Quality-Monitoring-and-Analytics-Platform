import React, { useEffect, useState } from 'react';
import { ChevronRight, LogOut, Menu, Moon, Sun } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '@/services/api';
import { authUtils } from '@/lib/utils/auth';
import { ENDPOINTS } from '@/services/endpoints';
import { cn } from '@/lib/utils';
import { findNav } from './nav';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface NavbarProps {
  toggleSidebar: () => void;
}

interface Profile {
  username: string;
  email?: string;
}

function initialDark() {
  const saved = localStorage.getItem('theme');
  return saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function initials(name: string) {
  const parts = name.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || name.slice(0, 2).toUpperCase();
}

/** Colours cross-fade for a moment when the theme flips, instead of snapping */
function withThemeTransition(apply: () => void) {
  const root = document.documentElement;
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.classList.add('theme-transition');
    window.setTimeout(() => root.classList.remove('theme-transition'), 420);
  }
  apply();
}

const Navbar: React.FC<NavbarProps> = ({ toggleSidebar }) => {
  const [isDarkMode, setIsDarkMode] = useState(initialDark);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const crumb = findNav(pathname);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
  }, [isDarkMode]);

  useEffect(() => {
    let cancelled = false;
    api
      .get<Profile>(ENDPOINTS.AUTH.PROFILE)
      .then((response) => {
        if (!cancelled) setProfile(response.data);
      })
      .catch(() => {
        // a failed profile lookup only hides the name; auth errors are handled by the api client
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleTheme = () => {
    const next = !isDarkMode;
    withThemeTransition(() => setIsDarkMode(next));
    localStorage.setItem('theme', next ? 'dark' : 'light');
  };

  const signOut = () => {
    authUtils.clearTokens();
    setConfirmSignOut(false);
    navigate('/login', { replace: true });
  };

  return (
    <>
      <nav className="glass-bar fixed top-0 z-30 w-full border-b transition-[padding] duration-300 ease-out lg:pl-[var(--sidebar-w)]">
        <div className="flex h-16 items-center justify-between gap-3 px-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <button
              onClick={toggleSidebar}
              className="rounded-lg p-2 text-neutral-600 hover:bg-neutral-100 lg:hidden dark:text-neutral-300 dark:hover:bg-white/[0.06]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav aria-label="Breadcrumb" className="min-w-0">
              <ol className="flex min-w-0 items-center gap-1.5 text-sm">
                <li className="hidden shrink-0 text-neutral-500 md:block dark:text-neutral-400">Bihar Air Quality</li>
                {crumb && (
                  <>
                    <li className="hidden shrink-0 md:block" aria-hidden>
                      <ChevronRight className="h-3.5 w-3.5 text-neutral-300 dark:text-neutral-600" />
                    </li>
                    <li className="hidden shrink-0 text-neutral-500 sm:block dark:text-neutral-400">{crumb.group.label}</li>
                    <li className="hidden shrink-0 sm:block" aria-hidden>
                      <ChevronRight className="h-3.5 w-3.5 text-neutral-300 dark:text-neutral-600" />
                    </li>
                    <li className="truncate font-medium text-neutral-900 dark:text-neutral-50" aria-current="page">
                      {crumb.item.name}
                    </li>
                  </>
                )}
              </ol>
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              onClick={toggleTheme}
              className="relative grid h-9 w-9 place-items-center overflow-hidden rounded-full text-neutral-600 transition-colors hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 dark:text-neutral-300 dark:hover:bg-white/[0.06]"
              aria-label={isDarkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDarkMode ? 'Light theme' : 'Dark theme'}
            >
              <Sun
                className={cn(
                  'absolute h-[18px] w-[18px] transition-all duration-500 ease-out',
                  isDarkMode ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-50 opacity-0'
                )}
                aria-hidden
              />
              <Moon
                className={cn(
                  'absolute h-[18px] w-[18px] transition-all duration-500 ease-out',
                  isDarkMode ? 'rotate-90 scale-50 opacity-0' : 'rotate-0 scale-100 opacity-100'
                )}
                aria-hidden
              />
            </button>

            {profile && (
              <div className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-1 sm:pr-3" title={profile.email || profile.username}>
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-forest-500 to-forest-700 text-[11px] font-semibold tracking-wide text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]"
                  aria-hidden
                >
                  {initials(profile.username)}
                </span>
                <span className="hidden max-w-[10rem] leading-tight sm:block">
                  <span className="block truncate text-[13px] font-medium text-neutral-800 dark:text-neutral-100">{profile.username}</span>
                  {profile.email && <span className="block truncate text-[11px] text-neutral-500 dark:text-neutral-400">{profile.email}</span>}
                </span>
              </div>
            )}

            <span className="mx-1 hidden h-6 w-px bg-neutral-200 sm:block dark:bg-white/[0.08]" aria-hidden />

            <button
              onClick={() => setConfirmSignOut(true)}
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-500 dark:text-neutral-300 dark:hover:bg-white/[0.06] dark:hover:text-white"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </nav>

      <AlertDialog open={confirmSignOut} onOpenChange={setConfirmSignOut}>
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out?</AlertDialogTitle>
            <AlertDialogDescription>You'll need to log in again to open the dashboard.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={signOut} className="bg-red-600 text-white hover:bg-red-700">
              Sign out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default Navbar;
