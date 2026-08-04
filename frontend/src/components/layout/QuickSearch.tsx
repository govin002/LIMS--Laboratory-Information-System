import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Dialog from '@mui/material/Dialog';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import SearchIcon from '@mui/icons-material/Search';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { useTheme } from '@mui/material/styles';
import { navItems } from '../../lib/navigation.tsx';
import { useAuthStore } from '../../stores/auth-store';

interface QuickSearchProps {
  open: boolean;
  onClose: () => void;
}

export function QuickSearch({ open, onClose }: QuickSearchProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const theme = useTheme();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const isAdmin = user?.roles.includes('Admin');

  // Filter items by permission and search query
  const filteredItems = navItems.filter((item) => {
    const hasPermission = isAdmin || user?.permissions.includes(item.permission);
    if (!hasPermission) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return item.label.toLowerCase().includes(q) || item.path.toLowerCase().includes(q);
  });

  // Reset state when opening
  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      // Focus input after dialog opens
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  const handleSelect = (index: number) => {
    const item = filteredItems[index];
    if (item) {
      navigate(item.path);
      onClose();
    }
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % filteredItems.length);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
        break;
      case 'Enter':
        e.preventDefault();
        handleSelect(selectedIndex);
        break;
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 3,
          boxShadow: theme.palette.mode === 'dark' ? '0 20px 60px rgba(0,0,0,0.5)' : '0 20px 60px rgba(0,0,0,0.15)',
          overflow: 'hidden',
          mt: -12,
        },
      }}
    >
      {/* Search input */}
      <Box sx={{ px: 2, pt: 2, pb: 1 }}>
        <TextField
          inputRef={inputRef}
          fullWidth
          placeholder="Search pages..."
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelectedIndex(0);
          }}
          onKeyDown={handleKeyDown}
          variant="outlined"
          size="medium"
          autoComplete="off"
          slotProps={{
            input: {
              startAdornment: <SearchIcon sx={{ color: theme.palette.text.disabled, mr: 1.5, fontSize: 20 }} />,
              sx: {
                borderRadius: 2,
                fontSize: '1rem',
                '& .MuiOutlinedInput-notchedOutline': { borderColor: theme.palette.divider },
                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: theme.palette.primary.light },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: theme.palette.primary.main, borderWidth: 2 },
              },
            },
          }}
        />
      </Box>

      {/* Results */}
      {filteredItems.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 6 }}>
          <Typography variant="body2" sx={{ color: theme.palette.text.disabled }}>No pages found</Typography>
        </Box>
      ) : (
        <List sx={{ px: 1.5, pb: 1.5, maxHeight: 320, overflow: 'auto' }} disablePadding>
          {filteredItems.map((item, index) => {
            const isSelected = index === selectedIndex;
            return (
              <ListItemButton
                key={item.path}
                selected={isSelected}
                onClick={() => handleSelect(index)}
                sx={{
                  borderRadius: 2,
                  mb: 0.3,
                  px: 1.5,
                  py: 1.2,
                  bgcolor: isSelected ? theme.palette.action.selected : 'transparent',
                  '&:hover': { bgcolor: theme.palette.action.hover },
                  transition: 'all 0.12s ease',
                }}
              >
                <ListItemIcon sx={{ minWidth: 36, color: theme.palette.primary.main }}>
                  {item.icon}
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  sx={{
                    '& .MuiListItemText-primary': {
                      fontSize: '0.875rem',
                      fontWeight: isSelected ? 600 : 500,
                      color: theme.palette.text.primary,
                    },
                  }}
                />
                <Box
                  component="span"
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.3,
                    color: theme.palette.text.disabled,
                    fontSize: '0.6875rem',
                    opacity: isSelected ? 1 : 0,
                    transition: 'opacity 0.15s ease',
                  }}
                >
                  <OpenInNewIcon sx={{ fontSize: 12 }} />
                  Navigate
                </Box>
              </ListItemButton>
            );
          })}
        </List>
      )}
    </Dialog>
  );
}
