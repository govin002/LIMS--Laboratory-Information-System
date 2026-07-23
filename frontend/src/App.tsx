import { useEffect, useState, useMemo, createContext } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { getTheme } from './theme';

// Color mode context for toggling dark/light across the app
export const ColorModeContext = createContext({ toggleColorMode: () => {} });
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { PatientRegistrationPage } from './pages/PatientRegistrationPage';
import { PatientBillingPage } from './pages/PatientBillingPage';
import { PatientListPage } from './pages/PatientListPage';
import { SampleCollectionPage } from './pages/SampleCollectionPage';
import { LabReceivePage } from './pages/LabReceivePage';
import { CancelledItemsPage } from './pages/CancelledItemsPage';
import ResultVerificationPage from './pages/ResultVerificationPage';
import SettingsPage from './pages/SettingsPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { AppLayout } from './components/layout/app-layout';
import { ProtectedRoute } from './components/layout/protected-route';

import { useAuthStore } from './stores/auth-store';

export default function App() {
  const [mode, setMode] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('lims_theme_mode') as 'light' | 'dark') || 'light';
  });
  const initialize = useAuthStore((s) => s.initialize);
  const isInitialized = useAuthStore((s) => s.isInitialized);

  const colorMode = {
    toggleColorMode: () => setMode((prev) => prev === 'light' ? 'dark' : 'light'),
  };

  const theme = useMemo(() => getTheme(mode), [mode]);

  // Persist theme mode to localStorage
  useEffect(() => {
    localStorage.setItem('lims_theme_mode', mode);
  }, [mode]);

  useEffect(() => {
    initialize();
  }, [initialize]);

  // Show a loading screen while the auth cookie check is in progress
  if (!isInitialized) {
    return (
      <ColorModeContext.Provider value={colorMode}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: '100vh',
              gap: 2,
              bgcolor: theme.palette.background.default,
            }}
          >
            <CircularProgress size={48} />
            <Typography variant="body2" color="text.secondary">
              Loading...
            </Typography>
          </Box>
        </ThemeProvider>
      </ColorModeContext.Provider>
    );
  }

  return (
    <ColorModeContext.Provider value={colorMode}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          {/* Root — redirect directly to /login, no ProtectedRoute/AppLayout overhead */}
          <Route path="/" element={<Navigate to="/login" replace />} />

          {/* Layout route (no path) — wraps all app pages in ProtectedRoute + AppLayout */}
          <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
            <Route path="/dashboard" element={<ProtectedRoute permission="dashboard:read"><DashboardPage /></ProtectedRoute>} />
            <Route path="/registration" element={<ProtectedRoute permission="patients:create"><PatientRegistrationPage /></ProtectedRoute>} />
            <Route path="/billing" element={<ProtectedRoute permission="patients:create"><PatientBillingPage /></ProtectedRoute>} />
            <Route path="/billing/cancelled" element={<ProtectedRoute permission="patients:read"><CancelledItemsPage /></ProtectedRoute>} />
            <Route path="/patients" element={<ProtectedRoute permission="patients:read"><PatientListPage /></ProtectedRoute>} />
            <Route path="/samples" element={<ProtectedRoute permission="samples:read"><SampleCollectionPage /></ProtectedRoute>} />
            <Route path="/receive" element={<ProtectedRoute permission="samples:read"><LabReceivePage /></ProtectedRoute>} />
            <Route path="/results" element={<ProtectedRoute permission="results:entry"><ResultVerificationPage /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}
