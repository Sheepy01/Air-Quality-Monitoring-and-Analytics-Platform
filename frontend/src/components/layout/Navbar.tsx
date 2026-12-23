import React, { useEffect, useState } from 'react';
import { LogOut, Menu, Moon, Sun, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/services/api';
import { authUtils } from '@/lib/utils/auth';
import { ENDPOINTS } from '@/services/endpoints';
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

const Navbar: React.FC<NavbarProps> = ({ toggleSidebar }) => {
  const [isDarkMode, setIsDarkMode] = useState(initialDark);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const navigate = useNavigate();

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
    setIsDarkMode(next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
  };

  const signOut = () => {
    authUtils.clearTokens();
    setConfirmSignOut(false);
    navigate('/login', { replace: true });
  };

  return (
    <>
      <nav className="fixed top-0 z-30 w-full border-b border-neutral-200 bg-white/95 backdrop-blur lg:pl-64 dark:border-neutral-800 dark:bg-neutral-900/95">
        <div className="flex h-16 items-center justify-between px-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <button
              onClick={toggleSidebar}
              className="rounded-md p-2 text-neutral-600 hover:bg-neutral-100 lg:hidden dark:text-neutral-300 dark:hover:bg-neutral-800"
              aria-label="Open menu"
            >
              <Menu className="h-6 w-6" />
            </button>
            <p className="hidden truncate text-sm font-medium text-neutral-700 sm:block dark:text-neutral-200">
              Air Quality Research and Analytics Platform
              <span className="ml-2 font-normal text-neutral-400">· Bihar</span>
            </p>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <button
              onClick={toggleTheme}
              className="rounded-full p-2 text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
              aria-label={isDarkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {isDarkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>

            {profile && (
              <div className="hidden items-center gap-2 px-2 sm:flex" title={profile.email || profile.username}>
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-neutral-100 dark:bg-neutral-800">
                  <User className="h-4 w-4 text-neutral-600 dark:text-neutral-300" aria-hidden />
                </div>
                <span className="max-w-[10rem] truncate text-sm font-medium text-neutral-700 dark:text-neutral-200">{profile.username}</span>
              </div>
            )}

            <button
              onClick={() => setConfirmSignOut(true)}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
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
