import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { useAuthStore } from '../stores/auth-store';

const ORGANISATIONS = [
  { label: 'GOVINDA PATHOLOGY', value: 'govinda-pathology', icon: 'GP' },
  { label: 'SAHAJ MANGLA', value: 'sahaj-mangla', icon: 'SM' },
  { label: 'DR. NAGARKOTI', value: 'dr-nagarkoti', icon: 'DN' },
];

export function SuperadminLoginPage() {
  const navigate = useNavigate();
  const { login, logout, isLoading, error, isAuthenticated, hasRole } = useAuthStore();
  const [roleError, setRoleError] = useState<string | null>(null);

  const [org, setOrg] = useState(ORGANISATIONS[0].value);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [pendingLogin, setPendingLogin] = useState(false);

  // Already signed in as a Superadmin: skip straight to the dashboard.
  useEffect(() => {
    if (isAuthenticated && hasRole('Superadmin')) {
      navigate('/superadmin/dashboard', { replace: true });
    }
  }, [isAuthenticated, hasRole, navigate]);

  if (isLoading) {
    return (
      <Box
        sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (isAuthenticated && error) {
    return <Alert severity="error">{error}</Alert>;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pendingLogin) return; // ignore double submit
    setPendingLogin(true);
    setRoleError(null);
    try {
      // The organisation picker is informational; auth is per user.
      await login(username, password);
      if (!useAuthStore.getState().hasRole('Superadmin')) {
        // Valid user, but not a Superadmin: do not keep a session here.
        await logout();
        setRoleError('This account is not a Superadmin.');
        return;
      }
      navigate('/superadmin/dashboard', { replace: true });
    } catch {
      // The store has already put the message in `error`; nothing to rethrow.
    } finally {
      setPendingLogin(false);
    }
  }

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #0B1F3A 0%, #13294B 50%, #1B3A5B 100%)',
        p: 3,
      }}
    >
      <Box
        sx={{
          width: '100%',
          maxWidth: 420,
          backgroundColor: 'rgba(255,255,255,0.06)',
          border: '1px solid rgba(255,255,255,0.12)',
          borderRadius: 4,
          p: 4,
          boxShadow: '0 24px 64px rgba(0,0,0,0.4)',
        }}
      >
        {/* Branding header */}
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'center',
            mb: 3,
          }}
        >
          <Box
            sx={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #0D9488, #0F766E)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontWeight: 800,
              fontSize: '1.5rem',
            }}
          >
            <LockOutlinedIcon />
          </Box>
        </Box>

        <Typography
          variant="h4"
          component="h1"
          sx={{
            fontWeight: 800,
            textAlign: 'center',
            mb: 0.5,
            color: '#fff',
          }}
        >
          Superadmin
        </Typography>
        <Typography
          variant="body2"
          sx={{
            textAlign: 'center',
            color: 'rgba(255,255,255,0.65)',
            mb: 3,
          }}
        >
          Main-site administration
        </Typography>

        {/* Org selection */}
        <Box sx={{ mb: 2.5 }}>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.55)', mb: 1, display: 'block' }}>
            Associated organization
          </Typography>
          <Box
            sx={{
              display: 'flex',
              gap: 1,
              flexWrap: 'wrap',
            }}
          >
            {ORGANISATIONS.map((o) => (
              <Button
                key={o.value}
                variant={org === o.value ? 'contained' : 'outlined'}
                size="small"
                onClick={() => setOrg(o.value)}
                sx={{
                  textTransform: 'none',
                  fontWeight: 600,
                  fontSize: '0.75rem',
                  borderColor: org === o.value ? 'transparent' : 'rgba(255,255,255,0.25)',
                  color: org === o.value ? '#fff' : 'rgba(255,255,255,0.7)',
                  backgroundColor: org === o.value ? 'rgba(13,148,136,0.25)' : 'rgba(255,255,255,0.06)',
                  '&:hover': {
                    backgroundColor: 'rgba(13,148,136,0.15)',
                  },
                }}
              >
                {o.label}
              </Button>
            ))}
          </Box>
        </Box>

        <form onSubmit={onSubmit} noValidate>
          <TextField
            margin="normal"
            label="Username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="admin"
            fullWidth
            autoComplete="username"
            disabled={pendingLogin}
            sx={{ '& .MuiOutlinedInput-root': { color: '#fff' }, '& .MuiOutlinedInput-input': { color: '#fff' } }}
          />
          <TextField
            margin="normal"
            label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Admin@123"
            fullWidth
            autoComplete="current-password"
            disabled={pendingLogin}
            sx={{ '& .MuiOutlinedInput-root': { color: '#fff' }, '& .MuiOutlinedInput-input': { color: '#fff' } }}
          />

          {(roleError || error) && <Alert severity="error" sx={{ mb: 2 }}>{roleError || error}</Alert>}

          <Button
            type="submit"
            fullWidth
            variant="contained"
            disabled={pendingLogin}
            sx={{
              background: 'linear-gradient(135deg, #0D9488, #0F766E)',
              textTransform: 'none',
              fontWeight: 700,
              py: 1.25,
              '&:hover': { background: 'linear-gradient(135deg, #0F766E, #115E59)' },
            }}
          >
            {pendingLogin ? 'Signing in…' : 'Sign in as Superadmin'}
          </Button>
        </form>

        <Box
          sx={{
            mt: 3,
            textAlign: 'center',
            fontSize: '0.75rem',
            color: 'rgba(255,255,255,0.4)',
          }}
        >
          <Link
            to={`/login?next=${encodeURIComponent('/superadmin/dashboard')}`}
            style={{ color: 'rgba(255,255,255,0.4)' }}
          >
            ← Back to main admin login
          </Link>
        </Box>
      </Box>
    </Box>
  );
}
