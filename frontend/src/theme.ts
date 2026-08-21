import { createTheme, type ThemeOptions } from '@mui/material/styles';

const baseThemeOptions: ThemeOptions = {
  palette: {
    // ── Primary: Soft Blue (40%) ── Clean, modern, clinical ──
    primary: {
      main: '#3B82F6',
      light: '#93C5FD',
      dark: '#2563EB',
      contrastText: '#FFFFFF',
    },
    // ── Secondary: Slate (40%) ── Clean, neutral, structural ──
    secondary: {
      main: '#64748B',
      light: '#94A3B8',
      dark: '#475569',
      contrastText: '#FFFFFF',
    },
    // ── Accent: Teal (20%) ── Modern, scientific, actionable ──
    info: {
      main: '#0D9488',
      light: '#14B8A6',
      dark: '#0F766E',
    },
    success: {
      main: '#22C55E',
      light: '#4ADE80',
      dark: '#16A34A',
    },
    warning: {
      main: '#F59E0B',
      light: '#FBBF24',
      dark: '#D97706',
    },
    error: {
      main: '#EF4444',
      light: '#F87171',
      dark: '#DC2626',
    },
    background: {
      default: '#F7F9FC',
      paper: '#FFFFFF',
    },
    text: {
      primary: '#1E293B',
      secondary: '#64748B',
      disabled: '#94A3B8',
    },
    divider: '#E5EAF0',
  },
  typography: {
    fontFamily: "'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    h1: { fontWeight: 800, fontSize: '2rem', lineHeight: 1.2 },
    h2: { fontWeight: 700, fontSize: '1.5rem', lineHeight: 1.3 },
    h3: { fontWeight: 700, fontSize: '1.25rem', lineHeight: 1.4 },
    h4: { fontWeight: 600, fontSize: '1.125rem', lineHeight: 1.4 },
    h5: { fontWeight: 600, fontSize: '1rem', lineHeight: 1.5 },
    h6: { fontWeight: 600, fontSize: '0.875rem', lineHeight: 1.5 },
    subtitle1: { fontWeight: 600, fontSize: '1rem' },
    subtitle2: { fontWeight: 600, fontSize: '0.875rem' },
    body1: { fontSize: '0.875rem', lineHeight: 1.5 },
    body2: { fontSize: '0.8125rem', lineHeight: 1.5 },
    caption: { fontSize: '0.75rem' },
    overline: { fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' },
  },
  shape: {
    borderRadius: 8,
  },
  spacing: 4,
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 0,
          textTransform: 'none',
          fontWeight: 600,
          fontSize: '0.875rem',
          padding: '8px 20px',
          boxShadow: 'none',
          '&:hover': { boxShadow: 'none' },
        },
        contained: {
          boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
          '&:hover': { boxShadow: '0 4px 12px rgba(0,0,0,0.12)' },
        },
        containedPrimary: {
          background: 'linear-gradient(135deg, #3B82F6, #2563EB)',
          '&:hover': { background: 'linear-gradient(135deg, #2563EB, #1D4ED8)' },
        },
        containedInfo: {
          background: 'linear-gradient(135deg, #0D9488, #14B8A6)',
          color: '#FFFFFF',
          '&:hover': { background: 'linear-gradient(135deg, #0F766E, #0D9488)' },
        },
        sizeSmall: { padding: '4px 12px', fontSize: '0.8125rem' },
        sizeLarge: { padding: '12px 28px', fontSize: '1rem' },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          boxShadow: '0 1px 3px rgba(0,0,0,0.05), 0 1px 2px rgba(0,0,0,0.03)',
          border: '1px solid #E5EAF0',
        },
      },
    },        MuiCardHeader: {
          styleOverrides: {
            root: {
              borderBottom: '1px solid',
              borderColor: '#E5EAF0',
              padding: '16px 20px',
            },
            title: {
              fontSize: '0.9375rem',
              fontWeight: 700,
              color: '#1E293B',
            },
            subheader: {
              fontSize: '0.75rem',
              color: '#94A3B8',
            },
          },
        },
    MuiCardContent: {
      styleOverrides: {
        root: {
          padding: '20px',
          '&:last-child': { paddingBottom: '20px' },
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            backgroundColor: '#FFFFFF',
            '&:hover .MuiOutlinedInput-notchedOutline': {
              borderColor: '#60A5FA',
            },
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderColor: '#3B82F6',
              borderWidth: 2,
            },
          },
          '& .MuiInputLabel-root.Mui-focused': {
            color: '#3B82F6',
          },
        },
      },
    },
    MuiTableHead: {
      styleOverrides: {
        root: {
          '& .MuiTableCell-head': {
            fontWeight: 700,
            fontSize: '0.75rem',
            color: '#64748B',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            backgroundColor: '#F7F9FC',
            borderBottom: '2px solid #93C5FD',
            padding: '12px 16px',
          },
        },
      },
    },
    MuiTableBody: {
      styleOverrides: {
        root: {
          '& .MuiTableCell-body': {
            padding: '12px 16px',
            fontSize: '0.875rem',
            color: '#334155',
            borderBottom: '1px solid #E5EAF0',
          },
          '& .MuiTableRow-root:hover': {
            backgroundColor: '#F1F5F9',
          },
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          fontWeight: 500,
          fontSize: '0.75rem',
          height: 28,
        },
        filled: {
          '&.MuiChip-colorSuccess': { backgroundColor: '#F0FDF4', color: '#166534' },
          '&.MuiChip-colorWarning': { backgroundColor: '#FEFCE8', color: '#854D0E' },
          '&.MuiChip-colorError': { backgroundColor: '#FEF2F2', color: '#991B1B' },
          '&.MuiChip-colorInfo': { backgroundColor: '#F0FDFA', color: '#0F766E' },
          '&.MuiChip-colorPrimary': { backgroundColor: '#EFF6FF', color: '#2563EB' },
          '&.MuiChip-colorSecondary': { backgroundColor: '#F1F5F9', color: '#475569' },
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 16,
          boxShadow: '0 20px 60px rgba(0,0,0,0.12)',
        },
      },
    },        MuiDialogTitle: {
          styleOverrides: {
            root: {
              fontSize: '1.125rem',
              fontWeight: 700,
              color: '#1E293B',
              padding: '20px 24px',
              borderBottom: '1px solid',
              borderColor: '#E5EAF0',
            },
          },
        },
    MuiDialogContent: {
      styleOverrides: {
        root: {
          padding: '24px',
        },
      },
    },        MuiDialogActions: {
          styleOverrides: {
            root: {
              padding: '16px 24px',
              borderTop: '1px solid',
              borderColor: '#E5EAF0',
            },
          },
        },
    MuiTabs: {
      styleOverrides: {
        indicator: {
          backgroundColor: '#3B82F6',
          height: 3,
          borderRadius: 1.5,
        },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          fontWeight: 600,
          fontSize: '0.875rem',
          padding: '12px 20px',
          borderRadius: '8px',
          minHeight: 48,
          transition: 'all 0.15s ease',
          '&:hover': {
            backgroundColor: '#F1F5F9',
            color: '#2563EB',
          },
          '&.Mui-selected': {
            color: '#2563EB',
            backgroundColor: '#EFF6FF',
          },
        },
      },
    },
    MuiAvatar: {
      styleOverrides: {
        root: {
          fontWeight: 600,
          fontSize: '0.875rem',
        },
        colorDefault: {
          background: 'linear-gradient(135deg, #3B82F6, #2563EB)',
          color: '#FFFFFF',
        },
      },
    },
    MuiAlert: {
      styleOverrides: {
        root: {
          borderRadius: 12,
        },
        standardSuccess: { backgroundColor: '#F0FDF4', color: '#166534' },
        standardError: { backgroundColor: '#FEF2F2', color: '#991B1B' },
        standardWarning: { backgroundColor: '#FEFCE8', color: '#854D0E' },
        standardInfo: { backgroundColor: '#F0FDFA', color: '#0F766E' },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          borderRadius: 6,
          backgroundColor: '#1E293B',
          fontSize: '0.75rem',
          padding: '6px 12px',
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          border: 'none',
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
        },
      },
    },
  },
};

export function getTheme(mode: 'light' | 'dark') {
  const isDark = mode === 'dark';
  return createTheme({
    ...baseThemeOptions,
    palette: {
      ...baseThemeOptions.palette,
      mode,
      ...(isDark ? {
        primary: {
          main: '#1E3A5F',
          light: '#2E5A8A',
          dark: '#0F2440',
          contrastText: '#FFFFFF',
        },
        background: {
          default: '#0F172A',
          paper: '#1E293B',
        },
        text: {
          primary: '#F1F5F9',
          secondary: '#94A3B8',
          disabled: '#64748B',
        },
        divider: '#334155',
      } : {
        background: {
          default: '#F7F9FC',
          paper: '#FFFFFF',
        },
        text: {
          primary: '#1E293B',
          secondary: '#64748B',
          disabled: '#94A3B8',
        },
        divider: '#E5EAF0',
      }),
    },
    components: {
      ...baseThemeOptions.components,
      ...(isDark ? {
        MuiButton: {
          styleOverrides: {
            containedPrimary: {
              background: 'linear-gradient(135deg, #1E3A5F, #2E5A8A)',
              '&:hover': { background: 'linear-gradient(135deg, #0F2440, #1E3A5F)' },
            },
          },
        },
        MuiTabs: {
          styleOverrides: {
            indicator: {
              backgroundColor: '#0D9488',
              height: 3,
              borderRadius: 1.5,
            },
          },
        },
        MuiAvatar: {
          styleOverrides: {
            colorDefault: {
              background: 'linear-gradient(135deg, #1E3A5F, #2E5A8A)',
              color: '#FFFFFF',
            },
          },
        },
        MuiCard: {
          styleOverrides: {
            root: {
              borderRadius: 12,
              boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
              border: '1px solid #334155',
              bgcolor: '#1E293B',
            },
          },
        },
        MuiTextField: {
          styleOverrides: {
            root: {
              '& .MuiOutlinedInput-root': {
                backgroundColor: '#0F172A',
                '&:hover .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#2E5A8A',
                },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                  borderColor: '#1E3A5F',
                  borderWidth: 2,
                },
              },
              '& .MuiInputLabel-root.Mui-focused': {
                color: '#1E3A5F',
              },
            },
          },
        },
        MuiTableHead: {
          styleOverrides: {
            root: {
              '& .MuiTableCell-head': {
                fontWeight: 700,
                fontSize: '0.75rem',
                color: '#94A3B8',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                backgroundColor: '#0F172A',
                borderBottom: '2px solid #1E3A5F',
                padding: '12px 16px',
              },
            },
          },
        },
        MuiTableBody: {
          styleOverrides: {
            root: {
              '& .MuiTableCell-body': {
                padding: '12px 16px',
                fontSize: '0.875rem',
                color: '#E2E8F0',
                borderBottom: '1px solid #334155',
              },
              '& .MuiTableRow-root:hover': {
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                transition: 'background-color 0.15s ease',
              },
            },
          },
        },
        MuiChip: {
          styleOverrides: {
            root: {
              borderRadius: 8,
              fontWeight: 500,
              fontSize: '0.75rem',
              height: 28,
            },
            filled: {
              '&.MuiChip-colorSuccess': { backgroundColor: '#052E16', color: '#86EFAC' },
              '&.MuiChip-colorWarning': { backgroundColor: '#422006', color: '#FDE68A' },
              '&.MuiChip-colorError': { backgroundColor: '#450A0A', color: '#FCA5A5' },
              '&.MuiChip-colorInfo': { backgroundColor: '#042F2E', color: '#5EEAD4' },
              '&.MuiChip-colorPrimary': { backgroundColor: '#0F2440', color: '#93C5FD' },
              '&.MuiChip-colorSecondary': { backgroundColor: '#1E293B', color: '#94A3B8' },
            },
          },
        },
        MuiDialog: {
          styleOverrides: {
            paper: {
              borderRadius: 16,
              boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
              backgroundImage: 'none',
            },
          },
        },
        MuiCardHeader: {
          styleOverrides: {
            root: {
              borderBottom: '1px solid #334155',
            },
            title: {
              color: '#F1F5F9',
            },
            subheader: {
              color: '#94A3B8',
            },
          },
        },
        MuiDialogActions: {
          styleOverrides: {
            root: {
              borderTop: '1px solid',
              borderColor: '#334155',
            },
          },
        },
        MuiDialogTitle: {
          styleOverrides: {
            root: {
              color: '#F1F5F9',
              borderBottom: '1px solid #334155',
            },
          },
        },
        MuiTab: {
          styleOverrides: {
            root: {
              borderRadius: '8px',
              minHeight: 48,
              transition: 'all 0.15s ease',
              '&:hover': {
                backgroundColor: 'rgba(255, 255, 255, 0.06)',
                color: '#F1F5F9',
              },
              '&.Mui-selected': {
                color: '#F1F5F9',
                backgroundColor: 'rgba(30, 58, 95, 0.35)',
              },
            },
          },
        },
        MuiAlert: {
          styleOverrides: {
            root: {
              borderRadius: 12,
            },
            standardSuccess: { backgroundColor: '#052E16', color: '#86EFAC' },
            standardError: { backgroundColor: '#450A0A', color: '#FCA5A5' },
            standardWarning: { backgroundColor: '#422006', color: '#FDE68A' },
            standardInfo: { backgroundColor: '#042F2E', color: '#5EEAD4' },
          },
        },
      } : {}),
    },
  });
}

export default getTheme;

