import {
  Activity,
  Bookmark,
  Bot,
  LayoutDashboard,
  Map,
  Settings,
} from 'lucide-react';

export const NAV_ITEMS = [
  {
    id: 'overview',
    label: 'Overview',
    path: '/',
    icon: LayoutDashboard,
    implemented: true,
  },
  {
    id: 'analysis',
    label: 'Temperature Analysis',
    path: '/analysis',
    icon: Activity,
    implemented: true,
  },
  {
    id: 'explorer',
    label: 'Heatmap Explorer',
    path: '/explorer',
    icon: Map,
    implemented: true,
  },
  {
    id: 'assistant',
    label: 'AI Assistant',
    path: '/ai-assistant',
    icon: Bot,
    implemented: true,
  },
  {
    id: 'reports',
    label: 'Saved Reports',
    path: '/reports',
    icon: Bookmark,
    implemented: false,
  },
  {
    id: 'settings',
    label: 'Settings',
    path: '/settings',
    icon: Settings,
    implemented: false,
  },
];

export const getPageIdFromPath = (pathname = '/') => {
  const match = NAV_ITEMS.find((item) => item.path === pathname);
  return match ? match.id : 'overview';
};
