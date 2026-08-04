import DashboardIcon from '@mui/icons-material/Dashboard';
import DescriptionIcon from '@mui/icons-material/Description';
import PeopleIcon from '@mui/icons-material/People';
import ScienceIcon from '@mui/icons-material/Science';
import AssignmentIcon from '@mui/icons-material/Assignment';
import CancelIcon from '@mui/icons-material/Cancel';
import SettingsIcon from '@mui/icons-material/Settings';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';

// ─── Navigation Types ────────────────────────────────────────

export interface NavItem {
  label: string;
  path: string;
  icon: React.ReactNode;
  permission: string;
}

export interface NavModule {
  label: string;
  items: NavItem[];
}

// ─── Navigation Modules ──────────────────────────────────────

export const navModules: NavModule[] = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', path: '/dashboard', icon: <DashboardIcon />, permission: 'dashboard:read' },
    ],
  },
  {
    label: 'Patient Management',
    items: [
      { label: 'Registration', path: '/registration', icon: <DescriptionIcon />, permission: 'patients:create' },
      { label: 'Patient List', path: '/patients', icon: <PeopleIcon />, permission: 'patients:read' },
    ],
  },
  {
    label: 'Billing',
    items: [
      { label: 'Billing', path: '/billing', icon: <ReceiptLongIcon />, permission: 'patients:create' },
      { label: 'Cancelled Items', path: '/billing/cancelled', icon: <CancelIcon />, permission: 'patients:read' },
    ],
  },
  {
    label: 'Laboratory',
    items: [
      { label: 'Sample Collection', path: '/samples', icon: <ScienceIcon />, permission: 'samples:read' },
      { label: 'Results', path: '/results', icon: <AssignmentIcon />, permission: 'results:entry' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { label: 'Settings', path: '/settings', icon: <SettingsIcon />, permission: 'settings' },
    ],
  },
];

/** Flat list of all nav items (for QuickSearch and other consumers) */
export const navItems: NavItem[] = navModules.flatMap((m) => m.items);
