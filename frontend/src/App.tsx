import { useEffect, useState, useMemo, Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import { getTheme } from './theme';

import { ColorModeContext } from './lib/color-mode-context';
import { LoginPage } from './pages/LoginPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { SuperadminDashboardPage } from './pages/SuperadminDashboardPage';
import { AppLayout } from './components/layout/app-layout';
import { ProtectedRoute } from './components/layout/protected-route';
import { LoadingScreen } from './components/LoadingScreen';
import GlobalErrorSnackbar from './components/GlobalErrorSnackbar';

import { useAuthStore } from './stores/auth-store';
import { loadPrintSettingsFromServer } from './lib/reportDataMapper';

// ── Lazy-loaded page chunks (code-split on route) ────────
const LazyDashboardPage = lazy(() => import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage })));
const LazyPatientRegistrationPage = lazy(() => import('./pages/PatientRegistrationPage').then(m => ({ default: m.PatientRegistrationPage })));
const LazyPatientBillingPage = lazy(() => import('./pages/PatientBillingPage').then(m => ({ default: m.PatientBillingPage })));
const LazyPatientListPage = lazy(() => import('./pages/PatientListPage').then(m => ({ default: m.PatientListPage })));
const LazySampleCollectionPage = lazy(() => import('./pages/SampleCollectionPage').then(m => ({ default: m.SampleCollectionPage })));
const LazyCancelledItemsPage = lazy(() => import('./pages/CancelledItemsPage').then(m => ({ default: m.CancelledItemsPage })));
const LazyResultVerificationPage = lazy(() => import('./pages/ResultVerificationPage'));
const LazySettingsPage = lazy(() => import('./pages/SettingsPage'));
const LazyPermissionsPage = lazy(() => import('./pages/PermissionsPage'));
const LazyMonitoringPage = lazy(() => import('./pages/MonitoringPage'));
const LazySuperadminLoginPage = lazy(() => import('./pages/SuperadminLoginPage').then(m => ({ default: m.SuperadminLoginPage })));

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

  // After the session check completes, pull the lab-wide print settings
  // from the backend so print workflow rules are enforced consistently
  // across every browser (not just the one that saved them).
  useEffect(() => {
    if (isInitialized) {
      loadPrintSettingsFromServer().catch(() => {});
    }
  }, [isInitialized]);

  // Show a loading screen while the auth cookie check is in progress
  if (!isInitialized) {
    return (
      <ColorModeContext.Provider value={colorMode}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <LoadingScreen message="Checking session..." />
        </ThemeProvider>
      </ColorModeContext.Provider>
    );
  }

  return (
    <ColorModeContext.Provider value={colorMode}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
      <GlobalErrorSnackbar />
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          {/* Root — redirect directly to /login, no ProtectedRoute/AppLayout overhead */}
          <Route path="/" element={<Navigate to="/login" replace />} />

          {/* Superadmin login (public, no ProtectedRoute/SuperadminGuard) */}
          <Route path="/superadmin/login" element={<Suspense fallback={<LoadingScreen message="Loading…" />}><LazySuperadminLoginPage /></Suspense>} />

          {/* Superadmin dashboard — requires the Superadmin ROLE (dashboard:read is held by every role) */}
          <Route
            path="/superadmin/dashboard"
            element={
              <ProtectedRoute role="Superadmin" loginPath="/superadmin/login">
                <Suspense fallback={<LoadingScreen message="Loading dashboard…" />}>
                  <SuperadminDashboardPage />
                </Suspense>
              </ProtectedRoute>
            }
          />

          {/* Layout route (no path) — wraps all app pages in ProtectedRoute + AppLayout */}
          <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
            {/* Each child route is lazy-loaded and wrapped in Suspense for smooth transitions */}
            <Route path="/dashboard" element={<Suspense fallback={<LoadingScreen message="Loading dashboard..." />}><ProtectedRoute permission="dashboard:read"><LazyDashboardPage /></ProtectedRoute></Suspense>} />
            <Route path="/registration" element={<Suspense fallback={<LoadingScreen message="Loading registration..." />}><ProtectedRoute permission="patients:create"><LazyPatientRegistrationPage /></ProtectedRoute></Suspense>} />
            <Route path="/billing" element={<Suspense fallback={<LoadingScreen message="Loading billing..." />}><ProtectedRoute permission="billing:create"><LazyPatientBillingPage /></ProtectedRoute></Suspense>} />
            <Route path="/billing/cancelled" element={<Suspense fallback={<LoadingScreen message="Loading..." />}><ProtectedRoute permission="patients:read"><LazyCancelledItemsPage /></ProtectedRoute></Suspense>} />
            <Route path="/patients" element={<Suspense fallback={<LoadingScreen message="Loading patients..." />}><ProtectedRoute permission="patients:read"><LazyPatientListPage /></ProtectedRoute></Suspense>} />
            <Route path="/patients/:id" element={<Suspense fallback={<LoadingScreen message="Loading patient..." />}><ProtectedRoute permission="patients:read"><LazyPatientListPage /></ProtectedRoute></Suspense>} />
            <Route path="/samples" element={<Suspense fallback={<LoadingScreen message="Loading samples..." />}><ProtectedRoute permission="samples:read"><LazySampleCollectionPage /></ProtectedRoute></Suspense>} />
            <Route path="/results" element={<Suspense fallback={<LoadingScreen message="Loading results..." />}><ProtectedRoute permission="results:entry"><LazyResultVerificationPage /></ProtectedRoute></Suspense>} />
            <Route path="/settings" element={<Suspense fallback={<LoadingScreen message="Loading settings..." />}><ProtectedRoute permission="settings:read"><LazySettingsPage /></ProtectedRoute></Suspense>} />
            <Route path="/settings/permissions" element={<Suspense fallback={<LoadingScreen message="Loading permissions..." />}><ProtectedRoute permission="roles:read"><LazyPermissionsPage /></ProtectedRoute></Suspense>} />
            <Route path="/monitoring" element={<Suspense fallback={<LoadingScreen message="Loading monitoring..." />}><ProtectedRoute permission="monitoring:read"><LazyMonitoringPage /></ProtectedRoute></Suspense>} />
          </Route>

          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}
