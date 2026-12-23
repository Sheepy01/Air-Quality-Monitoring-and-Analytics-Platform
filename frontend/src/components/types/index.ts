export interface NavigationItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  /** Server-granted capability needed to see the item (all signed-in users if absent) */
  capability?: import('@/store/authStore').Capability;
  /** Served by Django, not the SPA: open with a full page load in a new tab */
  external?: boolean;
  /** Used for breadcrumbs only */
  hidden?: boolean;
}

export interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}