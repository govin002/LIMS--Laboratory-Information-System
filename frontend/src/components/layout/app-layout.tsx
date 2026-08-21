import { useState, useEffect, useContext, useCallback } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import { useTheme } from '@mui/material/styles';
import DarkModeIcon from '@mui/icons-material/DarkMode';
import LightModeIcon from '@mui/icons-material/LightMode';
import SearchIcon from '@mui/icons-material/Search';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import MedicalServicesIcon from '@mui/icons-material/MedicalServices';
import { Sidebar } from './sidebar';
import { QuickSearch } from './QuickSearch';
import { ColorModeContext } from '../../lib/color-mode-context';
import { siteApi } from '../../lib/api-settings';
import { useAuthStore } from '../../stores/auth-store';
import { useIdleTimeout } from '../../hooks/useIdleTimeout';
import { IdleTimeoutDialog } from '../IdleTimeoutDialog';

const pageTitles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/registration': 'Registration',
  '/billing': 'Billing Orders',
  '/patients': 'Patient List',
  '/samples': 'Sample Collection',
  '/results': 'Result Entry',
  '/settings': 'Settings',
};

const SIDEBAR_STORAGE_KEY = 'lims_sidebar_collapsed';

export function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const [labName, setLabName] = useState('');
  const colorMode = useContext(ColorModeContext);
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const location = useLocation();
  const navigate = useNavigate();
  const { isAuthenticated, logout } = useAuthStore();

  // Only Dashboard shows the header; all other pages are full-screen
  const showHeader = location.pathname === '/dashboard';

  // ── Idle timeout (15 min) ──────────────────────────────
  const handleIdleTimeout = useCallback(() => {
    logout();
    navigate('/login', { replace: true });
  }, [logout, navigate]);

  const { showWarning, remainingSeconds, resetTimer, idleProgress } = useIdleTimeout({
    enabled: isAuthenticated,
    onTimeout: handleIdleTimeout,
  });

  const handleStayLoggedIn = useCallback(() => {
    resetTimer();
  }, [resetTimer]);

  // Load lab/organization name from site settings
  const loadLabName = useCallback(async () => {
    try {
      const { data } = await siteApi.get();
      setLabName(data?.invoice_org_name || data?.lab_name || '');
    } catch {
      setLabName('');
    }
  }, []);

  useEffect(() => {
    loadLabName();
  }, [loadLabName]);

  const title = Object.entries(pageTitles).find(([path]) =>
    location.pathname.startsWith(path)
  )?.[1] || 'LIS';

  // Persist sidebar state to localStorage
  useEffect(() => {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  // Global keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Cmd/Ctrl+K → Open search
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
      // Cmd/Ctrl+B → Toggle sidebar
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarCollapsed((prev) => !prev);
      }
      // Ctrl+Shift+L → Logout
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        logout();
        navigate('/login', { replace: true });
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [logout, navigate]);

  return (
    <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden', bgcolor: theme.palette.background.default, position: 'relative' }}>
      <Sidebar collapsed={sidebarCollapsed} idleProgress={idleProgress} />

      {/* Toggle button - sits above main content on the sidebar edge */}
      <Tooltip title="Toggle sidebar (Ctrl+B)" placement="right" arrow>
        <IconButton
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          size="small"
          sx={{
            position: 'absolute',
            left: sidebarCollapsed ? 46 : 218,
            top: 34,
            zIndex: 1200,
            width: 28,
            height: 28,
            bgcolor: theme.palette.primary.main,
            color: theme.palette.common.white,
            '&:hover': {
              bgcolor: theme.palette.primary.dark,
              transform: 'scale(1.1)',
              animation: 'none',
            },
            transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1), background 0.2s ease',
            boxShadow: `0 2px 8px ${theme.palette.primary.main}4D`, // 30% opacity
            animation: 'pulse 2.5s ease-in-out infinite',
            [`@keyframes pulse`]: {
              '0%': { transform: 'scale(1)', boxShadow: `0 2px 8px ${theme.palette.primary.main}4D` },
              '50%': { transform: 'scale(1.08)', boxShadow: `0 4px 16px ${theme.palette.primary.main}80` },
              '100%': { transform: 'scale(1)', boxShadow: `0 2px 8px ${theme.palette.primary.main}4D` },
            },
          }}
        >
          {sidebarCollapsed ? <ChevronRightIcon sx={{ fontSize: 16 }} /> : <ChevronLeftIcon sx={{ fontSize: 16 }} />}
        </IconButton>
      </Tooltip>

      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Header — only visible on Dashboard */}
        {showHeader && (
          <Box sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            height: 64,
            px: 3,
            borderBottom: '1px solid',
            borderColor: theme.palette.divider,
            bgcolor: theme.palette.background.paper,
            boxShadow: isDark ? '0 1px 3px rgba(0,0,0,0.2)' : '0 1px 3px rgba(0,0,0,0.04)',
          }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.text.primary, fontSize: '1.25rem' }}>
                {title}
              </Typography>
              <Box
                onClick={() => setSearchOpen(true)}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  height: 34,
                  px: 1.5,
                  borderRadius: 2,
                  border: '1px solid',
                  borderColor: theme.palette.divider,
                  bgcolor: isDark ? theme.palette.background.default : '#F8FAFC',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  '&:hover': {
                    borderColor: theme.palette.text.disabled,
                    bgcolor: isDark ? theme.palette.background.paper : '#F1F5F9',
                  },
                }}
              >
                <SearchIcon sx={{ fontSize: 16, color: theme.palette.text.disabled }} />
                <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontWeight: 400 }}>Search pages...</Typography>
                <Box
                  component="span"
                  sx={{
                    fontSize: '0.625rem',
                    color: theme.palette.text.disabled,
                    bgcolor: theme.palette.divider,
                    px: 0.6,
                    py: 0.2,
                    borderRadius: 0.8,
                    fontWeight: 600,
                    letterSpacing: '0.02em',
                  }}
                >
                  ⌘K
                </Box>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              {/* Lab name from settings */}
              {labName && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mr: 1 }}>
                  <MedicalServicesIcon sx={{ fontSize: 16, color: theme.palette.primary.main }} />
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: 700,
                      color: theme.palette.primary.main,
                      fontSize: '0.8125rem',
                      maxWidth: 200,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {labName}
                  </Typography>
                </Box>
              )}
              <Tooltip title={isDark ? 'Light mode' : 'Dark mode'}>
                <IconButton
                  size="small"
                  onClick={colorMode.toggleColorMode}
                  sx={{
                    color: theme.palette.text.secondary,
                    transition: 'all 0.2s ease',
                    '&:hover': { color: isDark ? '#FBBF24' : '#F59E0B' },
                  }}
                >
                  {isDark ? <LightModeIcon fontSize="small" /> : <DarkModeIcon fontSize="small" />}
                </IconButton>
              </Tooltip>
            </Box>
          </Box>
        )}

        {/* Content */}
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0 }}>
          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'auto', p: 2, minHeight: 0 }}>
            <Outlet />
          </Box>
        </Box>
      </Box>

      {/* Quick Search Dialog */}
      <QuickSearch open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Idle Timeout Warning Dialog */}
      <IdleTimeoutDialog
        open={showWarning}
        remainingSeconds={remainingSeconds}
        onStayLoggedIn={handleStayLoggedIn}
      />
    </Box>
  );
}
