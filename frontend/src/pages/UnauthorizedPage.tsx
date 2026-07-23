import { Link } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Avatar from '@mui/material/Avatar';
import { useTheme } from '@mui/material/styles';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlined';

export function UnauthorizedPage() {
  const theme = useTheme();
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', bgcolor: theme.palette.background.default }}>
      <Box sx={{ textAlign: 'center', maxWidth: 400, px: 3 }}>
        <Avatar sx={{ width: 80, height: 80, bgcolor: theme.palette.error.light + '20', mx: 'auto', mb: 3 }}>
          <ErrorOutlineIcon sx={{ fontSize: 40, color: theme.palette.error.main }} />
        </Avatar>
        <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.text.primary, mb: 1 }}>Unauthorized</Typography>
        <Typography variant="body2" sx={{ color: theme.palette.text.secondary, mb: 4 }}>You don't have the required permissions to access this page.</Typography>
        <Button component={Link} to="/dashboard" variant="contained">Back to Dashboard</Button>
      </Box>
    </Box>
  );
}