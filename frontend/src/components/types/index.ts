export interface NavigationItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
}

export interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}