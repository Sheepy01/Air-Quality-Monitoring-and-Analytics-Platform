import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface UIState {
  sidebarOpen: boolean
  /** Desktop sidebar shown as an icon rail */
  sidebarCollapsed: boolean
  toggleSidebarCollapsed: () => void
  themeMode: 'light' | 'dark'
  toggleSidebar: () => void
  setSidebarOpen: (open: boolean) => void
  toggleTheme: () => void
  setTheme: (theme: 'light' | 'dark') => void
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarOpen: false,
      sidebarCollapsed: false,
      themeMode: 'light',
      toggleSidebarCollapsed: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      
      toggleTheme: () => set((state) => ({ 
        themeMode: state.themeMode === 'light' ? 'dark' : 'light' 
      })),
      setTheme: (theme) => set({ themeMode: theme }),
    }),
    {
      name: 'ui-storage',
      partialize: (state) => ({ themeMode: state.themeMode, sidebarCollapsed: state.sidebarCollapsed }),
    }
  )
)