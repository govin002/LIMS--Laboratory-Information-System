import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import { useTheme } from '@mui/material/styles';
import Avatar from '@mui/material/Avatar';
import MedicalServicesIcon from '@mui/icons-material/MedicalServices';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { useAuthStore } from '../stores/auth-store';
import { getLoginImages } from '../lib/api';
import { API_BASE, useLabBranding } from '../lib/branding';

interface LoginImage {
  id: string;
  filename: string;
  title?: string | null;
  subtitle?: string | null;
}

export function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginImages, setLoginImages] = useState<LoginImage[]>([]);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const { labName, logoUrl, setLogoUrl } = useLabBranding();
  const theme = useTheme();
  const { login, isLoading, error, isAuthenticated } = useAuthStore();
  const navigate = useNavigate();

  // If user is already authenticated, redirect to dashboard immediately
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  // Fetch login images from public API
  useEffect(() => {
    getLoginImages()
      .then((data) => {
        if (Array.isArray(data)) setLoginImages(data);
      })
      .catch(() => {
        // Silently fail — the panel will show default content
      });
  }, []);



  // Auto-rotate through login images every 5 seconds
  useEffect(() => {
    if (loginImages.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % loginImages.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [loginImages.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) return;
    try {
      await login(username, password);
      navigate('/dashboard', { replace: true });
    } catch {
      // Error already displayed via store's `error` state → Alert component
    }
  };

  const currentImage = loginImages[currentImageIndex] || null;

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      {/* Left - Login Form */}
      <Box sx={{ width: { xs: '100%', sm: '50%' }, display: 'flex', flexDirection: 'column', justifyContent: 'center', px: { xs: 4, lg: 8 } }}>
        <Box sx={{ maxWidth: 400, mx: 'auto', width: '100%' }}>
          {/* Logo — dynamic lab branding (name + uploaded logo) */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 5 }}>
            {logoUrl ? (
              <Box sx={{
                width: 48,
                height: 48,
                borderRadius: 2,
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: theme.palette.background.paper,
                border: '1px solid',
                borderColor: theme.palette.divider,
                boxShadow: '0 4px 14px rgba(59,130,246,0.15)',
                flexShrink: 0,
              }}>
                <img
                  src={logoUrl}
                  alt="Lab logo"
                  onError={() => setLogoUrl('')}
                  style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                />
              </Box>
            ) : (
              <Avatar sx={{ bgcolor: '#3B82F6', width: 48, height: 48, borderRadius: 2, boxShadow: '0 4px 14px rgba(59,130,246,0.3)' }}>
                <MedicalServicesIcon />
              </Avatar>
            )}
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h4" sx={{ fontWeight: 700, color: theme.palette.text.primary, fontSize: '1.5rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {labName || 'LIS'}
              </Typography>
              <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>Laboratory Information System</Typography>
            </Box>
          </Box>

          <Typography variant="h5" sx={{ fontWeight: 600, color: theme.palette.text.primary, mb: 0.5 }}>Welcome back</Typography>
          <Typography variant="body2" sx={{ color: theme.palette.text.secondary, mb: 4 }}>Sign in to your account to continue</Typography>

          <Box component="form" onSubmit={handleSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <TextField
              label="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              fullWidth
              autoFocus
              autoComplete="username"
              size="medium"
            />
            <TextField
              label="Password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              fullWidth
              autoComplete="current-password"
              size="medium"
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton onClick={() => setShowPassword(!showPassword)} edge="end" size="small">
                        {showPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />

            {error && <Alert severity="error" sx={{ borderRadius: 2 }}>{error}</Alert>}

            <Button
              type="submit"
              variant="contained"
              size="large"
              fullWidth
              disabled={isLoading || !username || !password}
              sx={{ py: 1.5 }}
            >
              {isLoading ? <CircularProgress size={22} sx={{ color: 'white' }} /> : 'Sign in'}
            </Button>
          </Box>

          <Typography variant="caption" sx={{ display: 'block', textAlign: 'center', mt: 6, color: theme.palette.text.disabled }}>LIS v1.0 — Laboratory Information System
          </Typography>
        </Box>
      </Box>

      {/* Right - Dynamic Content Panel */}
      <Box sx={{
        display: { xs: 'none', sm: 'flex' },
        width: '50%',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #1D4ED8 0%, #3B82F6 60%, #60A5FA 100%)',
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Dot grid background */}
        <Box sx={{
          position: 'absolute',
          inset: 0,
          opacity: 0.08,
          backgroundImage: 'radial-gradient(circle at 25px 25px, white 1px, transparent 0)',
          backgroundSize: '50px 50px',
        }} />

        <Box sx={{ position: 'relative', zIndex: 1, maxWidth: 480, px: 6, textAlign: 'center' }}>
          {currentImage ? (
            /* ── Dynamic Image from backend ── */
            <>
              <Box
                component="img"
                src={`${API_BASE}/uploads/login-images/${currentImage.filename}`}
                alt={currentImage.title || 'Laboratory'}
                sx={{
                  width: '100%',
                  maxHeight: 260,
                  objectFit: 'cover',
                  borderRadius: 3,
                  mb: 3,
                  boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
                  border: '1px solid rgba(255,255,255,0.1)',
                }}
              />
              {currentImage.title && (
                <Typography variant="h3" sx={{ color: 'white', fontWeight: 700, mb: 1 }}>
                  {currentImage.title}
                </Typography>
              )}
              {currentImage.subtitle && (
                <Typography sx={{ color: '#5EEAD4', fontSize: '1.1rem' }}>
                  {currentImage.subtitle}
                </Typography>
              )}
              {/* Image navigation dots */}
              {loginImages.length > 1 && (
                <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1, mt: 3 }}>
                  {loginImages.map((_, idx) => (
                    <Box
                      key={idx}
                      onClick={() => setCurrentImageIndex(idx)}
                      sx={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        bgcolor: idx === currentImageIndex ? '#5EEAD4' : 'rgba(255,255,255,0.3)',
                        cursor: 'pointer',
                        transition: 'all 0.3s ease',
                        '&:hover': { bgcolor: '#5EEAD4', transform: 'scale(1.3)' },
                      }}
                    />
                  ))}
                </Box>
              )}
            </>
          ) : (
            /* ── Default fallback when no images from API ── */
            <>
              {logoUrl ? (
                <Box sx={{
                  width: 96,
                  height: 96,
                  bgcolor: 'rgba(255,255,255,0.12)',
                  backdropFilter: 'blur(8px)',
                  mx: 'auto',
                  mb: 4,
                  borderRadius: 3,
                  p: 2,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1px solid rgba(255,255,255,0.15)',
                }}>
                  <img src={logoUrl} alt="Lab logo" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                </Box>
              ) : (
                <Avatar sx={{ width: 96, height: 96, bgcolor: 'rgba(255,255,255,0.1)', backdropFilter: 'blur(8px)', mx: 'auto', mb: 4, borderRadius: 3 }}>
                  <MedicalServicesIcon sx={{ fontSize: 48 }} />
                </Avatar>
              )}
              <Typography variant="h3" sx={{ color: 'white', fontWeight: 700, mb: 2 }}>
                {labName || 'Complete Lab Management'}
              </Typography>
              <Typography sx={{ color: '#5EEAD4', fontSize: '1.1rem' }}>
                Patient registration, billing, sample tracking, result entry, and reporting — all in one place.
              </Typography>
            </>
          )}
        </Box>
      </Box>
    </Box>
  );
}
