import { keyframes } from '@mui/material/styles';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';

export interface LoadingScreenProps {
  /** Main loading message shown below the spinner (default: "Initializing...") */
  message?: string;
  /** Subtitle shown above the spinner (default: "Laboratory Information Management System") */
  subtitle?: string;
  /** If true, shows a full-viewport backdrop with no sidebar/layout (default: true) */
  fullViewport?: boolean;
}

// ── Animations ──────────────────────────────────────────
const fadeIn = keyframes`
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: translateY(0); }
`;

const syringePulse = keyframes`
  0% { transform: scale(1); filter: drop-shadow(0 8px 24px rgba(13,148,136,0.25)); }
  50% { transform: scale(1.03); filter: drop-shadow(0 12px 32px rgba(13,148,136,0.35)); }
  100% { transform: scale(1); filter: drop-shadow(0 8px 24px rgba(13,148,136,0.25)); }
`;

const breatheBg = keyframes`
  0% { opacity: 0.06; transform: scale(1); }
  50% { opacity: 0.12; transform: scale(1.05); }
  100% { opacity: 0.06; transform: scale(1); }
`;

const bloodFill = keyframes`
  from { transform: scaleY(0); }
  to { transform: scaleY(1); }
`;

const plungerPull = keyframes`
  from { transform: translateY(0); }
  to { transform: translateY(-6px); }
`;

const bloodPulse = keyframes`
  0%, 100% { opacity: 0.7; }
  50% { opacity: 1; }
`;

const shimmer = keyframes`
  0% { transform: translateX(-100%); }
  100% { transform: translateX(200%); }
`;

export function LoadingScreen({
  message = 'Initializing...',
  subtitle = 'Laboratory Information Management System',
  fullViewport = true,
}: LoadingScreenProps) {
  const theme = useTheme();

  const content = (
    <>
      {/* Decorative background circles */}
      <Box sx={{
        position: 'absolute',
        top: '-20%',
        right: '-10%',
        width: 400,
        height: 400,
        borderRadius: '50%',
        background: theme.palette.mode === 'dark'
          ? 'radial-gradient(circle, rgba(13,148,136,0.08) 0%, transparent 70%)'
          : 'radial-gradient(circle, rgba(13,148,136,0.06) 0%, transparent 70%)',
        pointerEvents: 'none',
        animation: `${breatheBg} 4s ease-in-out infinite`,
      }} />
      <Box sx={{
        position: 'absolute',
        bottom: '-15%',
        left: '-8%',
        width: 350,
        height: 350,
        borderRadius: '50%',
        background: theme.palette.mode === 'dark'
          ? 'radial-gradient(circle, rgba(99,102,241,0.08) 0%, transparent 70%)'
          : 'radial-gradient(circle, rgba(99,102,241,0.05) 0%, transparent 70%)',
        pointerEvents: 'none',
        animation: `${breatheBg} 4s ease-in-out 0.5s infinite`,
      }} />

      {/* Syringe Logo with Blood Fill Animation */}
      <Box sx={{
        width: 80,
        height: 80,
        borderRadius: 3,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: theme.palette.mode === 'dark'
          ? 'linear-gradient(135deg, #0D9488 0%, #0891B2 100%)'
          : 'linear-gradient(135deg, #0D9488 0%, #0E7490 100%)',
        zIndex: 1,
        animation: `${syringePulse} 3s ease-in-out infinite`,
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Syringe SVG — blood fills up inside the barrel */}
        <svg width="44" height="44" viewBox="0 0 44 52" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ display: 'block' }}>
          {/* Needle */}
          <path d="M22 40 L18 50 L26 50 Z" fill="#94A3B8" />
          <path d="M22 38 L20 42 L24 42 Z" fill="#CBD5E1" />
          <line x1="22" y1="40" x2="22" y2="50" stroke="#64748B" strokeWidth="1" />

          {/* Barrel outline */}
          <rect x="13" y="8" width="18" height="32" rx="3" stroke="#E2E8F0" strokeWidth="1.5" fill="rgba(255,255,255,0.15)" />

          {/* Blood fill (animated — fills from bottom of barrel upward) */}
          <g>
            <clipPath id="ls-barrel-clip">
              <rect x="14.5" y="9.5" width="15" height="29" rx="2" />
            </clipPath>
            <g clipPath="url(#ls-barrel-clip)">
              {/* Dark red blood base */}
              <rect
                x="14.5" y="10" width="15" height="29" rx="2"
                fill="#DC2626"
                style={{
                  transformOrigin: 'bottom',
                  animation: `${bloodFill} 2s ease-out forwards`,
                  transformBox: 'fill-box',
                }}
              />
              {/* Blood shimmer / highlight */}
              <rect
                x="14.5" y="10" width="6" height="29"
                fill="rgba(255,255,255,0.2)"
                rx="2"
                style={{
                  transformOrigin: 'bottom',
                  animation: `${bloodFill} 2s ease-out forwards`,
                  transformBox: 'fill-box',
                }}
              />
              {/* Animated shimmer line across blood */}
              <rect
                x="14.5" y="10" width="15" height="6"
                fill="rgba(255,255,255,0.15)"
                style={{
                  animation: `${shimmer} 2.5s ease-in-out 1s infinite`,
                }}
              />
              {/* Blood pulse glow */}
              <rect
                x="14.5" y="10" width="15" height="29" rx="2"
                fill="rgba(220,38,38,0.3)"
                style={{
                  transformOrigin: 'bottom',
                  animation: `${bloodFill} 2s ease-out forwards, ${bloodPulse} 2s ease-in-out 2s infinite`,
                  transformBox: 'fill-box',
                }}
              />
            </g>
          </g>

          {/* Plunger rubber stopper — pulled up as blood fills */}
          <rect x="15" y="6" width="14" height="4" rx="1.5" fill="#94A3B8"
            style={{
              animation: `${plungerPull} 2s ease-out forwards`,
            }}
          />
          {/* Plunger rod */}
          <rect x="20.5" y="0" width="3" height="6" rx="1" fill="#CBD5E1"
            style={{
              animation: `${plungerPull} 2s ease-out forwards`,
            }}
          />
          {/* Plunger handle */}
          <rect x="17" y="0" width="10" height="2" rx="1" fill="#94A3B8"
            style={{
              animation: `${plungerPull} 2s ease-out forwards`,
            }}
          />

          {/* Finger flanges (handles) */}
          <rect x="8" y="16" width="5" height="2" rx="1" fill="#CBD5E1" />
          <rect x="31" y="16" width="5" height="2" rx="1" fill="#CBD5E1" />

          {/* Barrel measurement marks */}
          <line x1="31.5" y1="14" x2="33.5" y2="14" stroke="#CBD5E1" strokeWidth="0.8" />
          <line x1="31.5" y1="20" x2="33.5" y2="20" stroke="#CBD5E1" strokeWidth="0.8" />
          <line x1="31.5" y1="26" x2="33.5" y2="26" stroke="#CBD5E1" strokeWidth="0.8" />
          <line x1="31.5" y1="32" x2="33.5" y2="32" stroke="#CBD5E1" strokeWidth="0.8" />
        </svg>
      </Box>

      {/* Subtitle */}
      <Typography sx={{
        fontSize: '1.125rem',
        fontWeight: 700,
        color: theme.palette.text.primary,
        letterSpacing: '0.02em',
        zIndex: 1,
        animation: `${fadeIn} 0.6s ease-out 0.15s both`,
      }}>
        {subtitle}
      </Typography>

      {/* Loading message + Spinner */}
      <Box sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1.5,
        zIndex: 1,
        animation: `${fadeIn} 0.6s ease-out 0.3s both`,
      }}>
        <CircularProgress size={20} sx={{ color: theme.palette.primary.main }} />
        <Typography variant="body2" sx={{
          color: theme.palette.text.secondary,
          fontWeight: 500,
          fontSize: '0.8125rem',
        }}>
          {message}
        </Typography>
      </Box>
    </>
  );

  if (!fullViewport) {
    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          flex: 1,
          gap: 3,
          position: 'relative',
          overflow: 'hidden',
          minHeight: 200,
          animation: `${fadeIn} 0.4s ease-out`,
        }}
      >
        {content}
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        gap: 3,
        bgcolor: theme.palette.background.default,
        position: 'relative',
        overflow: 'hidden',
        animation: `${fadeIn} 0.6s ease-out`,
      }}
    >
      {content}
    </Box>
  );
}
