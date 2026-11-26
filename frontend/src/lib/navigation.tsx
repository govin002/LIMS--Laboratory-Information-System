import SpaceDashboardIcon from '@mui/icons-material/SpaceDashboard';
import PersonAddAlt1Icon from '@mui/icons-material/PersonAddAlt1';
import GroupIcon from '@mui/icons-material/Group';
import PointOfSaleIcon from '@mui/icons-material/PointOfSale';
import BiotechIcon from '@mui/icons-material/Biotech';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import TuneIcon from '@mui/icons-material/Tune';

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
      { label: 'Dashboard', path: '/dashboard', icon: <SpaceDashboardIcon />, permission: 'dashboard:read' },
    ],
  },
  {
    label: 'Patient Management',
    items: [
      { label: 'Registration', path: '/registration', icon: <PersonAddAlt1Icon />, permission: 'patients:create' },
      { label: 'Patient List', path: '/patients', icon: <GroupIcon />, permission: 'patients:read' },
    ],
  },
  {
    label: 'Billing',
    items: [
      { label: 'Billing', path: '/billing', icon: <PointOfSaleIcon />, permission: 'billing:create' },
    ],
  },
  {
    label: 'Laboratory',
    items: [
      { label: 'Sample Collection', path: '/samples', icon: <BiotechIcon />, permission: 'samples:read' },
      { label: 'Results', path: '/results', icon: <FactCheckIcon />, permission: 'results:entry' },
    ],
  },
  {
    label: 'Administration',
    items: [
      { label: 'Settings', path: '/settings', icon: <TuneIcon />, permission: 'settings:read' },
    ],
  },
];

/** Flat list of all nav items (for QuickSearch and other consumers) */
export const navItems: NavItem[] = navModules.flatMap((m) => m.items);
