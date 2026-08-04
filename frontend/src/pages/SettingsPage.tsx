import { useState } from 'react';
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

import BusinessIcon from '@mui/icons-material/Business';
import ScienceIcon from '@mui/icons-material/Science';
import InventoryIcon from '@mui/icons-material/Inventory';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
import TuneIcon from '@mui/icons-material/Tune';
import GroupIcon from '@mui/icons-material/Group';
import SecurityIcon from '@mui/icons-material/Security';
import PaletteIcon from '@mui/icons-material/Palette';
import DescriptionIcon from '@mui/icons-material/Description';
import HistoryIcon from '@mui/icons-material/History';
import CounterIcon from '@mui/icons-material/Exposure';


import DeptSettings from './settings/DeptSettings';
import CatalogSettings from './settings/CatalogSettings';
import PackageSettings from './settings/PackageSettings';
import DoctorSettings from './settings/DoctorSettings';
import MetadataSettings from './settings/MetadataSettings';
import StaffSettings from './settings/StaffSettings';
import RbacSettings from './settings/RbacSettings';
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

interface SettingsTab {
  label: string;
  description: string;
  icon: React.ReactNode;
  tab: string;
  component: React.ReactNode;
  avatarBg: string;
}

const tabs: SettingsTab[] = [
  { label: 'Departments',    description: 'Manage lab departments and sections',            icon: <BusinessIcon />,     tab: 'departments',   component: <DeptSettings />,      avatarBg: '#1E3A5F' },
  { label: 'Test Catalog',   description: 'Configure tests, parameters, and pricing',       icon: <ScienceIcon />,      tab: 'tests',         component: <CatalogSettings />,    avatarBg: '#0D9488' },
  { label: 'Test Packages',  description: 'Bundle multiple tests into discounted packages',  icon: <InventoryIcon />,    tab: 'packages',      component: <PackageSettings />,    avatarBg: '#2E5A8A' },
  { label: 'Doctors',        description: 'Manage referring doctor profiles',               icon: <LocalHospitalIcon />, tab: 'doctors',       component: <DoctorSettings />,     avatarBg: '#0F766E' },
  { label: 'Reference Data', description: 'Units, methods, sources, organisms, antibiotics', icon: <TuneIcon />,         tab: 'metadata',      component: <MetadataSettings />,   avatarBg: '#475569' },
  { label: 'Staff',          description: 'Add and manage system users',                    icon: <GroupIcon />,        tab: 'staff',         component: <StaffSettings />,       avatarBg: '#1E3A5F' },
  { label: 'Roles & Permissions', description: 'Define roles and assign access permissions', icon: <SecurityIcon />,    tab: 'rbac',          component: <RbacSettings />,        avatarBg: '#0D9488' },
  { label: 'Branding',       description: 'Upload lab logo, letterhead, and login images',   icon: <PaletteIcon />,     tab: 'branding',      component: <BrandingSettings />,    avatarBg: '#2E5A8A' },
  { label: 'Audit Logs',     description: 'View system activity and user actions',           icon: <HistoryIcon />,     tab: 'audit',         component: <AuditLogSettings />,    avatarBg: '#475569' },
  { label: 'Comments',       description: 'Manage reusable test result comments',             icon: <DescriptionIcon />, tab: 'comments',     component: <CommentSettings />,     avatarBg: '#0D9488' },
  { label: 'Lab Workflow',   description: 'Configure workflow stages and role permissions',    icon: <TuneIcon />,       tab: 'workflow',     component: <WorkflowConfigSettings />, avatarBg: '#1E3A5F' },
  { label: 'Clients',        description: 'Manage referring organizations and clinics',        icon: <BusinessIcon />,   tab: 'clients',      component: <ClientSettings />,      avatarBg: '#0F766E' },
  { label: 'Analyte Codes',   description: 'Manage lab analyte codes separately from test parameters', icon: <TuneIcon />,       tab: 'analyte-codes',    component: <AnalyteCodeSettings />,    avatarBg: '#7C3AED' },
  { label: 'Analyte Mappings', description: 'Map external analyzer codes to internal analyte codes',   icon: <LinkIcon />,       tab: 'analyte-mappings', component: <AnalyzerMappingSettings />, avatarBg: '#0D9488' },
  { label: 'Analyzers',       description: 'Register lab analyzers and instruments',                  icon: <ScienceIcon />,    tab: 'analyzers',        component: <AnalyzerSettings />,    avatarBg: '#0D9488' },
  { label: 'Dashboard Exports', description: 'Export departmental monitoring reports as CSV',     icon: <HistoryIcon />,    tab: 'monitoring-exports', component: <MonitoringExportsSettings />, avatarBg: '#0891B2' },
  { label: 'API Integration', description: 'Connect to external analyzers and LIS systems',     icon: <TuneIcon />,       tab: 'api-integration', component: <ApiIntegrationSettings />, avatarBg: '#2E5A8A' },
  { label: 'Email', description: 'Configure SMTP for sending lab reports via email',        icon: <EmailIcon />,      tab: 'email-settings', component: <EmailSettings />, avatarBg: '#2563EB' },
  { label: 'Counters',      description: 'Manage bill and lab number counters',                   icon: <CounterIcon />,   tab: 'counters',      component: <CounterSettings />,    avatarBg: '#0D9488' },
  { label: 'Print Settings', description: 'Configure report columns, colors, and signature visibility', icon: <DescriptionIcon />, tab: 'print-settings', component: <PrintSettingsPanel />, avatarBg: '#004080' },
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
  { title: 'Lab Setup',           icon: <ScienceIcon />,     avatarBg: '#1E3A5F', keys: ['departments', 'tests', 'packages', 'doctors', 'metadata', 'comments'] },
  { title: 'Users & Access',      icon: <GroupIcon />,       avatarBg: '#0D9488', keys: ['staff', 'rbac', 'workflow', 'clients'] },
  { title: 'Appearance & Output', icon: <PaletteIcon />,     avatarBg: '#2E5A8A', keys: ['branding', 'signatures', 'email-settings', 'print-settings'] },
  { title: 'LIS Integration',     icon: <TuneIcon />,       avatarBg: '#7C3AED', keys: ['analyte-codes', 'analyte-mappings', 'analyzers', 'api-integration'] },
  { title: 'Monitoring',          icon: <HistoryIcon />,     avatarBg: '#475569', keys: ['audit', 'monitoring-exports', 'email-settings'] },
];

export default function SettingsPage() {
  const theme = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [dialogTab, setDialogTab] = useState<string | null>(null);

  const hash = location.hash.replace('#', '');
  const activeTab = tabs.find(t => t.tab === hash) ? hash : 'departments';

  const handleSelect = (newTab: string) => {
    setDialogTab(newTab);
    navigate(`/settings#${newTab}`, { replace: true });
  };

  const handleClose = () => {
    setDialogTab(null);
  };

  const dialogComponent = dialogTab
    ? tabs.find(t => t.tab === dialogTab)?.component || null
    : null;

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5 }}>Settings</Typography>

      <Grid container spacing={1.5} sx={{ mb: 2 }}>
        {groupMetas.map(group => {
          const groupTabs = tabs.filter(t => group.keys.includes(t.tab));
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
                      bgcolor: group.avatarBg,
                      color: '#FFFFFF',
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
                          onClick={() => handleSelect(t.tab)}
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1,
                            px: 1,
                            py: 0.5,
                            borderRadius: 1.25,
                            cursor: 'pointer',
                            bgcolor: isActive
                              ? (theme.palette.mode === 'dark' ? 'rgba(30, 58, 95, 0.3)' : '#F0F4F8')
                              : 'transparent',
                            transition: 'all 0.1s ease',
                            '&:hover': {
                              bgcolor: isActive
                                ? (theme.palette.mode === 'dark' ? 'rgba(30, 58, 95, 0.4)' : '#E8EDF3')
                                : (theme.palette.mode === 'dark' ? 'rgba(255,255,255,0.04)' : '#F8FAFC'),
                            },
                          }}
                        >
                          <Avatar
                            sx={{
                              width: 24,
                              height: 24,
                              bgcolor: isActive ? t.avatarBg : 'transparent',
                              color: isActive ? '#FFFFFF' : theme.palette.text.secondary,
                              border: '1px solid',
                              borderColor: isActive ? t.avatarBg : theme.palette.divider,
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
                            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: theme.palette.primary.main, flexShrink: 0 }} />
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
