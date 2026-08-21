import { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import Divider from '@mui/material/Divider';
import Tooltip from '@mui/material/Tooltip';
import { useTheme } from '@mui/material/styles';
import MedicalServicesIcon from '@mui/icons-material/MedicalServices';
import LogoutIcon from '@mui/icons-material/Logout';
import LockResetIcon from '@mui/icons-material/LockReset';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import { useAuthStore } from '../../stores/auth-store';
import { navModules } from '../../lib/navigation.tsx';
import { siteApi } from '../../lib/api-settings';
import { useLabBranding } from '../../lib/branding';
import ChangePasswordDialog from '../ChangePasswordDialog';
import { LogoutConfirmDialog } from '../LogoutConfirmDialog';

interface SidebarProps {
  collapsed: boolean;
  idleProgress?: number;
}

export function Sidebar({ collapsed, idleProgress = 0 }: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const theme = useTheme();
  const isAdmin = user?.roles.includes('Admin');
  const [pwdDialogOpen, setPwdDialogOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  const { labName, logoUrl, setLogoUrl } = useLabBranding();

  const [helpUrl, setHelpUrl] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const [helpLabel, setHelpLabel] = useState('Help & Docs');

  // Load site settings for Help & Docs configuration
  useEffect(() => {
    (async () => {
      try {
        const { data } = await siteApi.get();
        if (data) {
          setShowHelp(data.show_help_section === 'true');
          setHelpUrl(data.help_docs_url || '');
          setHelpLabel(data.help_label || 'Help & Docs');
        }
      } catch { /* settings not available */ }
    })();
  }, []);

  const sidebarWidth = collapsed ? 60 : 232;

  return (
    <Box sx={{
      width: sidebarWidth,
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      bgcolor: theme.palette.background.default,
      color: theme.palette.common.white,
      flexShrink: 0,
      transition: 'width 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
      overflow: 'hidden',
      position: 'relative',
      borderRight: '1px solid',
      borderColor: theme.palette.divider,
    }}>
      {/* Logo */}
      <Box sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: collapsed ? 'center' : 'flex-start',
        gap: collapsed ? 0 : 1.5,
        px: collapsed ? 0 : 2.5,
        py: 1.75,
        borderBottom: '1px solid',
        borderColor: theme.palette.divider,
        minHeight: 60,
      }}>
        {logoUrl ? (
          <Box
            component="img"
            src={logoUrl}
            alt="Lab logo"
            onError={() => setLogoUrl('')}
            sx={{
              width: collapsed ? 36 : 40,
              height: collapsed ? 36 : 40,
              objectFit: 'contain',
              flexShrink: 0,
            }}
          />
        ) : (
          <Avatar sx={{
            bgcolor: theme.palette.primary.main,
            width: 36,
            height: 36,
            borderRadius: 1.5,
            flexShrink: 0,
          }}>
            <MedicalServicesIcon sx={{ fontSize: 20 }} />
          </Avatar>
        )}
        <Tooltip title={!collapsed && labName ? labName : ''} placement="right" arrow>
          <Box sx={{
            // When collapsed, don't grow: flex-grow would consume the free
            // space and defeat justifyContent:'center', pushing the logo to
            // the left edge. flex-basis 0 + grow 0 keeps it at zero width.
            flex: collapsed ? '0 0 0%' : 1,
            minWidth: 0,
            overflow: 'hidden',
            whiteSpace: 'nowrap',
            opacity: collapsed ? 0 : 1,
            width: collapsed ? 0 : 'auto',
            transition: 'opacity 0.2s ease, width 0.2s ease',
          }}>
            <Typography sx={{ fontWeight: 700, fontSize: { xs: '0.6875rem', sm: '0.75rem', md: '0.8125rem' }, lineHeight: 1.3, color: theme.palette.text.primary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{labName || 'LIS'}</Typography>
            <Typography sx={{ fontSize: '0.75rem', lineHeight: 1.4, color: theme.palette.text.secondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{labName ? 'Laboratory' : 'Lab Management'}</Typography>
          </Box>
        </Tooltip>
      </Box>

      {/* Navigation Modules */}
      <List sx={{ flex: 1, overflow: 'auto', px: collapsed ? 0.5 : 1, py: 1 }}>
        {navModules.map((module) => {
          const visibleItems = module.items.filter((item) => {
            return isAdmin || user?.permissions.includes(item.permission);
          });
          if (visibleItems.length === 0) return null;

          return (
            <Box key={module.label} sx={{ mb: 0.5 }}>
              {/* Module label — hidden when collapsed */}
              {!collapsed && (
                <Typography
                  variant="caption"
                  sx={{
                    display: 'block',
                    px: 2,
                    py: 0.25,
                    fontSize: '0.5625rem',
                    fontWeight: 700,
                    color: theme.palette.text.disabled,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                  }}
                >
                  {module.label}
                </Typography>
              )}
              <Box sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 0.25,
                alignItems: collapsed ? 'center' : 'stretch',
                px: collapsed ? 0.5 : 0,
              }}      >
                {showHelp && helpUrl && (
                  <Tooltip key="help-docs" title={collapsed ? helpLabel : ''} placement="right" arrow>
                    <ListItemButton
                      onClick={() => window.open(helpUrl, '_blank', 'noopener,noreferrer')}
                      sx={{
                        borderRadius: 1.5,
                        mb: 0.2,
                        px: collapsed ? 1.5 : 2,
                        py: 0.6,
                        minHeight: 34,
                        justifyContent: collapsed ? 'center' : 'flex-start',
                        bgcolor: 'transparent',
                        color: theme.palette.text.secondary,
                        '&:hover': {
                          bgcolor: theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.06)' : theme.palette.background.paper,
                          color: theme.palette.mode === 'dark' ? theme.palette.common.white : '#3B82F6',
                          '& .MuiListItemIcon-root': { color: theme.palette.mode === 'dark' ? theme.palette.text.disabled : '#3B82F6' },
                        },
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <ListItemIcon sx={{
                        minWidth: collapsed ? 0 : 36,
                        justifyContent: 'center',
                        color: theme.palette.text.secondary,
                        transition: 'color 0.15s ease',
                      }}>
                        <HelpOutlineIcon />
                      </ListItemIcon>
                      <ListItemText
                        primary={helpLabel}
                        sx={{
                          opacity: collapsed ? 0 : 1,
                          width: collapsed ? 0 : 'auto',
                          overflow: 'hidden',
                          whiteSpace: 'nowrap',
                          transition: 'opacity 0.15s ease, width 0.15s ease',
                          '& .MuiListItemText-primary': {
                            fontSize: '0.8125rem',
                            fontWeight: 500,
                          }
                        }}
                      />
                    </ListItemButton>
                  </Tooltip>
                )}
                {visibleItems.map((item) => {
                  const isActive = location.pathname === item.path ||
                    (item.path !== '/' && location.pathname.startsWith(item.path));

                  const navButton = (
                    <ListItemButton
                      key={item.path}
                      onClick={() => navigate(item.path)}
                      sx={{
                        borderRadius: 1.5,
                        mb: 0.2,
                        px: collapsed ? 1.5 : 2,
                        py: 0.6,
                        minHeight: 34,
                        justifyContent: collapsed ? 'center' : 'flex-start',
                        bgcolor: 'transparent',
                        color: isActive
                          ? (theme.palette.mode === 'dark' ? '#93C5FD' : theme.palette.primary.main)
                          : theme.palette.text.secondary,
                        '&:hover': {
                          bgcolor: theme.palette.mode === 'dark' ? 'rgba(255, 255, 255, 0.06)' : theme.palette.background.paper,
                          color: theme.palette.mode === 'dark' ? theme.palette.common.white : '#3B82F6',
                          '& .MuiListItemIcon-root': { color: theme.palette.mode === 'dark' ? theme.palette.text.disabled : '#3B82F6' },
                        },
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <ListItemIcon sx={{
                        minWidth: collapsed ? 0 : 36,
                        justifyContent: 'center',
                        color: isActive
                          ? (theme.palette.mode === 'dark' ? '#93C5FD' : theme.palette.primary.main)
                          : theme.palette.text.secondary,
                        transition: 'color 0.15s ease',
                      }}>
                        {item.icon}
                      </ListItemIcon>
                      <ListItemText
                        primary={item.label}
                        sx={{
                          opacity: collapsed ? 0 : 1,
                          width: collapsed ? 0 : 'auto',
                          overflow: 'hidden',
                          whiteSpace: 'nowrap',
                          transition: 'opacity 0.15s ease, width 0.15s ease',
                          '& .MuiListItemText-primary': {
                            fontSize: '0.8125rem',
                            fontWeight: isActive ? 600 : 500,
                            color: isActive
                              ? (theme.palette.mode === 'dark' ? '#93C5FD' : theme.palette.primary.main)
                              : 'inherit',
                          }
                        }}
                      />
                    </ListItemButton>
                  );

                  if (collapsed) {
                    return (
                      <Tooltip key={item.path} title={item.label} placement="right" arrow>
                        {navButton}
                      </Tooltip>
                    );
                  }
                  return navButton;
                })}
              </Box>
            </Box>
          );
        })}
      </List>

      {/* User info */}
      <Divider />
      <Box sx={{
        px: collapsed ? 0 : 2,
        py: 1.25,
        display: 'flex',
        flexDirection: collapsed ? 'column' : 'row',
        alignItems: collapsed ? 'center' : 'center',
        justifyContent: collapsed ? 'center' : 'space-between',
        gap: 1,
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0, flex: 1 }}>
          <Tooltip title={collapsed ? user?.name || 'User' : ''} placement="right" arrow>
            <Avatar sx={{
              bgcolor: theme.palette.primary.main,
              width: 34,
              height: 34,
              fontSize: '0.75rem',
              fontWeight: 700,
              flexShrink: 0,
            }}>
              {user?.name?.charAt(0) || 'U'}
            </Avatar>
          </Tooltip>
          <Box sx={{
            minWidth: 0,
            flex: 1,
            overflow: 'hidden',
            opacity: collapsed ? 0 : 1,
            width: collapsed ? 0 : 'auto',
            transition: 'opacity 0.2s ease, width 0.2s ease',
          }}>
            <Typography sx={{
              fontSize: '0.8125rem',
              fontWeight: 600,
              color: theme.palette.text.primary,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}>{user?.name}</Typography>
            <Typography sx={{
              fontSize: '0.6875rem',
              color: theme.palette.text.secondary,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}>{user?.roles?.join(', ')}</Typography>
          </Box>
        </Box>

        {!collapsed && (
          <Tooltip title="Change password" placement="top" arrow>
            <Box
              onClick={() => setPwdDialogOpen(true)}
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 26,
                height: 26,
                borderRadius: 1,
                cursor: 'pointer',
                color: theme.palette.text.disabled,
                transition: 'all 0.15s ease',
                '&:hover': {
                  color: theme.palette.primary.main,
                  bgcolor: theme.palette.primary.main + '12',
                },
              }}
            >
              <LockResetIcon sx={{ fontSize: 15 }} />
            </Box>
          </Tooltip>
        )}
      </Box>

      {/* Prominent Logout Button */}
      <Box
        onClick={() => setLogoutDialogOpen(true)}
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'flex-start',
          gap: 1.5,
          mx: collapsed ? 1 : 2,
          mb: 1.5,
          px: collapsed ? 0 : 2,
          py: 1,
          borderRadius: 2,
          cursor: 'pointer',
          color: theme.palette.error.main,
          bgcolor: 'transparent',
          border: '1px solid',
          borderColor: theme.palette.divider,
          transition: 'all 0.2s ease',
          '&:hover': {
            bgcolor: theme.palette.error.main + '14',
            borderColor: theme.palette.error.main + '40',
            boxShadow: `0 1px 4px ${theme.palette.error.main}20`,
          },
          '&:active': {
            transform: 'scale(0.98)',
          },
        }}
      >
        {collapsed ? (
          <Tooltip title="Log Out" placement="right" arrow>
            <LogoutIcon sx={{ fontSize: 20 }} />
          </Tooltip>
        ) : (
          <>
            <LogoutIcon sx={{ fontSize: 20 }} />
            <Typography sx={{
              fontSize: '0.8125rem',
              fontWeight: 600,
              color: 'inherit',
            }}>
              Log Out
            </Typography>
            <Typography sx={{
              fontSize: '0.6875rem',
              color: theme.palette.text.disabled,
              ml: 'auto',
            }}>
              Ctrl+Shift+L
            </Typography>
          </>
        )}
      </Box>

      {/* Idle Timeout Progress Bar */}
      <Box sx={{
        width: '100%',
        height: 4,
        flexShrink: 0,
        bgcolor: theme.palette.divider,
        position: 'relative',
        overflow: 'hidden',
      }}>
        <Box sx={{
          height: '100%',
          width: `${idleProgress * 100}%`,
          bgcolor: idleProgress > 0.95
            ? theme.palette.error.main
            : idleProgress > 0.8
              ? theme.palette.warning.main
              : idleProgress > 0.05
                ? theme.palette.primary.main
                : 'transparent',
          transition: 'width 2s linear, background-color 0.5s ease',
          borderRadius: '0 2px 2px 0',
        }} />
      </Box>

      {/* Logout Confirmation Dialog */}
      <LogoutConfirmDialog
        open={logoutDialogOpen}
        onClose={() => setLogoutDialogOpen(false)}
        onConfirm={async () => {
          setLogoutDialogOpen(false);
          await useAuthStore.getState().logout();
          window.location.href = '/login';
        }}
      />

      {/* Change Password Dialog */}
      <ChangePasswordDialog open={pwdDialogOpen} onClose={() => setPwdDialogOpen(false)} />
    </Box>
  );
}
