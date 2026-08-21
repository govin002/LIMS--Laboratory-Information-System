import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTheme } from '@mui/material/styles';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import Grid from '@mui/material/Grid2';
import Avatar from '@mui/material/Avatar';
import Dialog from '@mui/material/Dialog';
import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';

import ApartmentIcon from '@mui/icons-material/Apartment';
import BiotechIcon from '@mui/icons-material/Biotech';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import StorageIcon from '@mui/icons-material/Storage';
import BadgeIcon from '@mui/icons-material/Badge';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import PaletteIcon from '@mui/icons-material/Palette';
import FindInPageIcon from '@mui/icons-material/FindInPage';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import AccountTreeIcon from '@mui/icons-material/AccountTree';
import CorporateFareIcon from '@mui/icons-material/CorporateFare';
import TagIcon from '@mui/icons-material/Tag';
import PrecisionManufacturingIcon from '@mui/icons-material/PrecisionManufacturing';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import NumbersIcon from '@mui/icons-material/Numbers';
import PrintIcon from '@mui/icons-material/Print';
import InsightsIcon from '@mui/icons-material/Insights';


import DeptSettings from './settings/DeptSettings';
import CatalogSettings from './settings/CatalogSettings';
import PackageSettings from './settings/PackageSettings';

import MetadataSettings from './settings/MetadataSettings';
import StaffSettings from './settings/StaffSettings';
import BrandingSettings from './settings/BrandingSettings';
import AuditLogSettings from './settings/AuditLogSettings';
import CommentSettings from './settings/CommentSettings';
import WorkflowConfigSettings from './settings/WorkflowConfigSettings';
import ClientSettings from './settings/ClientSettings';
import ApiIntegrationSettings from './settings/ApiIntegrationSettings';
import AnalyzerSettings from './settings/AnalyzerSettings';
import AnalyzerMappingSettings from './settings/AnalyzerMappingSettings';
import AnalyteCodeSettings from './settings/AnalyteCodeSettings';
import MonitoringExportsSettings from './settings/MonitoringExportsSettings';
import EmailSettings from './settings/EmailSettings';
import CounterSettings from './settings/CounterSettings';
import PrintSettingsPanel from './settings/PrintSettingsPanel';
import SignatureSettings from './settings/SignatureSettings';

interface SettingsTab {
  label: string;
  description: string;
  icon: React.ReactNode;
  tab: string;
  component?: React.ReactNode;
  avatarBg: string;
  /** When set, the tile navigates to this dedicated route instead of opening a dialog. */
  path?: string;
}

const tabs: SettingsTab[] = [
  { label: 'Departments',    description: 'Manage lab departments and sections',            icon: <ApartmentIcon />,     tab: 'departments',   component: <DeptSettings />,      avatarBg: '#3B82F6' },
  { label: 'Test Catalog',   description: 'Configure tests, parameters, and pricing',       icon: <BiotechIcon />,      tab: 'tests',         component: <CatalogSettings />,    avatarBg: '#0D9488' },
  { label: 'Test Packages',  description: 'Bundle multiple tests into discounted packages',  icon: <Inventory2Icon />,    tab: 'packages',      component: <PackageSettings />,    avatarBg: '#2563EB' },

  { label: 'Reference Data', description: 'Units, methods, sources, organisms, antibiotics', icon: <StorageIcon />,         tab: 'metadata',      component: <MetadataSettings />,   avatarBg: '#64748B' },
  { label: 'Staff',          description: 'Add and manage system users',                    icon: <BadgeIcon />,        tab: 'staff',         component: <StaffSettings />,       avatarBg: '#3B82F6' },
  { label: 'Branding',       description: 'Upload lab logo, letterhead, and login images',   icon: <PaletteIcon />,     tab: 'branding',      component: <BrandingSettings />,    avatarBg: '#2563EB' },
  { label: 'Audit Logs',     description: 'View system activity and user actions',           icon: <FindInPageIcon />,     tab: 'audit',         component: <AuditLogSettings />,    avatarBg: '#64748B' },
  { label: 'Comments',       description: 'Manage reusable test result comments',             icon: <ChatBubbleOutlineIcon />, tab: 'comments',     component: <CommentSettings />,     avatarBg: '#0D9488' },
  { label: 'Lab Workflow',   description: 'Configure workflow stages and role permissions',    icon: <AccountTreeIcon />,       tab: 'workflow',     component: <WorkflowConfigSettings />, avatarBg: '#3B82F6' },
  { label: 'Clients',        description: 'Manage referring organizations and clinics',        icon: <CorporateFareIcon />,   tab: 'clients',      component: <ClientSettings />,      avatarBg: '#14B8A6' },
  { label: 'Analyte Codes',   description: 'Manage lab analyte codes separately from test parameters', icon: <TagIcon />,       tab: 'analyte-codes',    component: <AnalyteCodeSettings />,    avatarBg: '#8B5CF6' },
  { label: 'Analyte Mappings', description: 'Map external analyzer codes to internal analyte codes',   icon: <LinkIcon />,       tab: 'analyte-mappings', component: <AnalyzerMappingSettings />, avatarBg: '#0D9488' },
  { label: 'Analyzers',       description: 'Register lab analyzers and instruments',                  icon: <PrecisionManufacturingIcon />,    tab: 'analyzers',        component: <AnalyzerSettings />,    avatarBg: '#0D9488' },
  { label: 'Dashboard Exports', description: 'Export departmental monitoring reports as CSV',     icon: <FileDownloadIcon />,    tab: 'monitoring-exports', component: <MonitoringExportsSettings />, avatarBg: '#06B6D4' },
  { label: 'API Integration', description: 'Connect to external analyzers and LIS systems',     icon: <LinkIcon />,       tab: 'api-integration', component: <ApiIntegrationSettings />, avatarBg: '#2563EB' },
  { label: 'Email', description: 'Configure SMTP for sending lab reports via email',        icon: <EmailIcon />,      tab: 'email-settings', component: <EmailSettings />, avatarBg: '#2563EB' },
  { label: 'Counters',      description: 'Manage bill and lab number counters',                   icon: <NumbersIcon />,   tab: 'counters',      component: <CounterSettings />,    avatarBg: '#0D9488' },
  { label: 'Signatures',     description: 'Assign staff members to report signature positions',     icon: <BadgeIcon />,        tab: 'signatures',    component: <SignatureSettings />,  avatarBg: '#3B82F6' },
  { label: 'Print Settings', description: 'Configure report columns, colors, and signature visibility', icon: <PrintIcon />, tab: 'print-settings', component: <PrintSettingsPanel />, avatarBg: '#3B82F6' },
];

// Tiles that open a dedicated route (full page) instead of a dialog.
const specialTiles: SettingsTab[] = [
  {
    label: 'Roles & Permissions',
    description: 'Define roles and allocate permissions (module tree)',
    icon: <AdminPanelSettingsIcon />,
    tab: 'rbac',
    avatarBg: '#0D9488',
    path: '/settings/permissions',
  },
];

// Add missing EmailIcon import
import EmailIcon from '@mui/icons-material/Email';
import LinkIcon from '@mui/icons-material/Link';

interface GroupMeta {
  title: string;
  icon: React.ReactNode;
  avatarBg: string;
  keys: string[];
}

const groupMetas: GroupMeta[] = [
  { title: 'Lab Setup',           icon: <BiotechIcon />,     avatarBg: '#3B82F6', keys: ['departments', 'tests', 'packages', 'metadata', 'comments'] },
  { title: 'Users & Access',      icon: <BadgeIcon />,       avatarBg: '#0D9488', keys: ['staff', 'rbac', 'workflow', 'clients'] },
  { title: 'Appearance & Output', icon: <PaletteIcon />,     avatarBg: '#2563EB', keys: ['branding', 'signatures', 'email-settings', 'print-settings'] },
  { title: 'LIS Integration',     icon: <LinkIcon />,       avatarBg: '#8B5CF6', keys: ['analyte-codes', 'analyte-mappings', 'analyzers', 'api-integration'] },
  { title: 'Monitoring',          icon: <InsightsIcon />,     avatarBg: '#64748B', keys: ['audit', 'monitoring-exports'] },
];

export default function SettingsPage() {
  const theme = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [dialogTab, setDialogTab] = useState<string | null>(null);

  const hash = location.hash.replace('#', '');
  const activeTab = tabs.find(t => t.tab === hash) ? hash : 'departments';

  // Open the dialog for whatever tab is in the URL hash — this makes deep
  // links like /settings#workflow open the right settings dialog directly
  // (also when clicking rows, which update the hash via handleSelect).
  useEffect(() => {
    if (tabs.some(t => t.tab === hash)) {
      setDialogTab(hash);
    }
  }, [hash]);

  const handleSelect = (newTab: string) => {
    setDialogTab(newTab);
    navigate(`/settings#${newTab}`, { replace: true });
  };

  const handleClose = () => {
    setDialogTab(null);
    // Clear the hash so revisiting /settings shows the grid again
    navigate('/settings', { replace: true });
  };

  const dialogComponent = dialogTab
    ? tabs.find(t => t.tab === dialogTab)?.component || null
    : null;

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5 }}>Settings</Typography>

      <Grid container spacing={1.5} sx={{ mb: 2 }}>
        {groupMetas.map(group => {
          const groupTabs = [
            ...tabs.filter(t => group.keys.includes(t.tab)),
            ...specialTiles.filter(t => group.keys.includes(t.tab)),
          ];
          if (groupTabs.length === 0) return null;

          return (
            <Grid key={group.title} size={{ xs: 12, md: 6 }}>
              <Card
                sx={{
                  borderRadius: 2.5,
                  height: '100%',
                  transition: 'box-shadow 0.2s ease',
                  '&:hover': {
                    boxShadow: theme.palette.mode === 'dark'
                      ? '0 4px 20px rgba(0,0,0,0.3)'
                      : '0 4px 20px rgba(0,0,0,0.06)',
                  },
                }}
              >
                <Box
                  sx={{
                    px: 1.5,
                    py: 1.25,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    borderBottom: '1px solid',
                    borderColor: theme.palette.divider,
                  }}
                >
                  <Avatar
                    sx={{
                      width: 28,
                      height: 28,
                      bgcolor: 'transparent',
                      backgroundImage: 'none',
                      color: group.avatarBg,
                      fontSize: '0.875rem',
                    }}
                  >
                    {group.icon}
                  </Avatar>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    {group.title}
                  </Typography>
                </Box>

                <CardContent sx={{ p: 1, '&:last-child': { pb: 1 } }}>
                  {groupTabs.map((t) => {
                    const isActive = activeTab === t.tab;
                    return (
                      <Box key={t.tab}>
                        <Box
                          onClick={() => t.path ? navigate(t.path) : handleSelect(t.tab)}
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1,
                            px: 1,
                            py: 0.5,
                            borderRadius: 1.25,
                            cursor: 'pointer',
                            bgcolor: 'transparent',
                            transition: 'all 0.1s ease',
                            '&:hover': {
                              bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : '#F8FAFC',
                            },
                          }}
                        >
                          <Avatar
                            sx={{
                              width: 24,
                              height: 24,
                              bgcolor: 'transparent',
                              backgroundImage: 'none',
                              color: t.avatarBg,
                              fontSize: '0.75rem',
                              transition: 'all 0.1s ease',
                            }}
                          >
                            {t.icon}
                          </Avatar>
                          <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Typography
                              variant="body2"
                              sx={{
                                fontWeight: 600,
                                color: isActive ? theme.palette.primary.main : theme.palette.text.primary,
                                lineHeight: 1.2,
                                fontSize: '0.8125rem',
                              }}
                            >
                              {t.label}
                            </Typography>
                          </Box>
                          {isActive && (
                            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: theme.palette.text.disabled, flexShrink: 0 }} />
                          )}
                        </Box>
                      </Box>
                    );
                  })}
                </CardContent>
              </Card>
            </Grid>
          );
        })}
      </Grid>

      {/* Settings content dialog — pops up instead of rendering below the cards */}
      <Dialog
        open={!!dialogTab}
        onClose={handleClose}
        maxWidth="xl"
        fullWidth
        slotProps={{
          backdrop: { sx: { bgcolor: theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.7)' : 'rgba(0,0,0,0.4)' } },
          paper: {
            sx: {
              borderRadius: 2.5,
              height: 'calc(100vh - 48px)',
              maxHeight: 'calc(100vh - 48px)',
              m: 2,
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            },
          },
        }}
      >
        {/* Dialog header with close button */}
        <Box sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 2.5,
          py: 1.25,
          borderBottom: '1px solid',
          borderColor: theme.palette.divider,
          flexShrink: 0,
        }}>
          <Typography sx={{ fontWeight: 700, fontSize: '0.9375rem' }}>
            {tabs.find(t => t.tab === dialogTab)?.label || ''}
          </Typography>
          <IconButton size="small" onClick={handleClose} sx={{ color: theme.palette.text.secondary }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>

        {/* Scrollable content area */}
        <Box sx={{ flex: 1, overflow: 'auto', px: 2.5, py: 2 }}>
          {dialogComponent}
        </Box>
      </Dialog>
    </Box>
  );
}
