import {
  Activity,
  Bookmark,
  LayoutDashboard,
  Map,
  Settings,
} from 'lucide-react';

export const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, implemented: true },
  {
    id: 'analysis',
    label: 'Temperature Analysis',
    icon: Activity,
    implemented: true,
  },
  { id: 'explorer', label: 'Heatmap Explorer', icon: Map, implemented: true },
  {
    id: 'reports',
    label: 'Saved Reports',
    icon: Bookmark,
    implemented: false,
  },
  { id: 'settings', label: 'Settings', icon: Settings, implemented: false },
];
