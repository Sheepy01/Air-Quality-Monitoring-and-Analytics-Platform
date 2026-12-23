import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, KeyRound, LogOut, Menu, Moon, Sun, Users } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { findNav } from './nav';
import { ROUTES } from '@/app/config';
import { useAuthStore } from '@/store/authStore';
import { AccessBadge } from '@/components/auth/AccessBadge';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface NavbarProps {
  toggleSidebar: () => void;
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
  const [signingOut, setSigningOut] = useState(false);
  const user = useAuthStore((s) => s.user);
  const endSession = useAuthStore((s) => s.signOut);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const crumb = findNav(pathname);
  const displayName = user ? user.full_name || user.username : '';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
  }, [isDarkMode]);

  const toggleTheme = () => {
    const next = !isDarkMode;
    withThemeTransition(() => setIsDarkMode(next));
    localStorage.setItem('theme', next ? 'dark' : 'light');
  };

  const signOut = async () => {
    setSigningOut(true);
    await endSession();
    setSigningOut(false);
    setConfirmSignOut(false);
    navigate(ROUTES.LOGIN, { replace: true });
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
            {user && <AccessBadge role={user.role} prefix className="mr-1 hidden lg:inline-flex" />}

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

            {user && (
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger
                  className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-1 outline-none transition-colors hover:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-forest-500 data-[state=open]:bg-neutral-100 sm:pr-2.5 dark:hover:bg-white/[0.06] dark:data-[state=open]:bg-white/[0.06]"
                  aria-label={`Account menu for ${displayName}`}
                >
                  <span
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-forest-500 to-forest-700 text-[11px] font-semibold tracking-wide text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]"
                    aria-hidden
                  >
                    {initials(displayName)}
                  </span>
                  <span className="hidden max-w-[11rem] text-left leading-tight sm:block">
                    <span className="block truncate text-[13px] font-medium text-neutral-800 dark:text-neutral-100">{displayName}</span>
                    <span className="block truncate text-[11px] text-neutral-500 dark:text-neutral-400">{user.role_label}</span>
                  </span>
                  <ChevronDown className="hidden h-3.5 w-3.5 text-neutral-400 sm:block" aria-hidden />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" sideOffset={8} className="w-64 rounded-xl p-1.5">
                  <DropdownMenuLabel className="px-2.5 pb-2.5 pt-2 font-normal">
                    <span className="block truncate text-sm font-medium text-neutral-900 dark:text-neutral-50">{displayName}</span>
                    <span className="block truncate text-xs text-neutral-500 dark:text-neutral-400">
                      {user.organisation || `@${user.username}`}
                    </span>
                    <AccessBadge role={user.role} prefix className="mt-2.5" />
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="cursor-pointer rounded-lg px-2.5 py-2">
                    <Link to={ROUTES.ACCOUNT}>
                      <KeyRound aria-hidden />
                      Account & password
                    </Link>
                  </DropdownMenuItem>
                  {user.permissions.manage_users && (
                    <DropdownMenuItem asChild className="cursor-pointer rounded-lg px-2.5 py-2">
                      <Link to={ROUTES.USERS}>
                        <Users aria-hidden />
                        User management
                      </Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onSelect={() => setConfirmSignOut(true)}
                    className="cursor-pointer rounded-lg px-2.5 py-2 text-red-700 focus:bg-red-50 focus:text-red-800 dark:text-red-300 dark:focus:bg-red-950/40 dark:focus:text-red-200"
                  >
                    <LogOut aria-hidden />
                    Sign out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>
      </nav>

      <AlertDialog open={confirmSignOut} onOpenChange={(open) => !signingOut && setConfirmSignOut(open)}>
        <AlertDialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle>Sign out?</AlertDialogTitle>
            <AlertDialogDescription>Your session ends on this device. You'll need your username and password to sign in again.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={signingOut}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(event) => {
                event.preventDefault();
                void signOut();
              }}
              disabled={signingOut}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {signingOut ? 'Signing out…' : 'Sign out'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default Navbar;
