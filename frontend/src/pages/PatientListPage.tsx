import { useState, useEffect } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Avatar from '@mui/material/Avatar';
import CircularProgress from '@mui/material/CircularProgress';
import Snackbar from '@mui/material/Snackbar';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import RefreshIcon from '@mui/icons-material/Refresh';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import NepaliDatePicker from '../components/NepaliDatePicker';
import { getPatients, searchPatients } from '../lib/api';
import { formatShortDate, getPatientName, getInitials, bsToAdDate } from '../lib/utils';
import type { Patient } from '../types';

export function PatientListPage() {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);

  useEffect(() => { loadPatients(); }, []);

  const loadPatients = async () => {
    try {
      setLoading(true);
      const data = await getPatients(1, 200);
      setPatients(data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load patients');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim() && !startDate && !endDate) { loadPatients(); return; }
    try {
      setLoading(true);
      const data = await searchPatients(searchQuery, bsToAdDate(startDate), bsToAdDate(endDate));
      setPatients(data);
      setError('');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Search failed — try again');
    } finally {
      setLoading(false);
    }
  };

  const clearFilters = () => {
    setSearchQuery('');
    setStartDate('');
    setEndDate('');
    loadPatients();
  };

  const hasActiveFilters = !!searchQuery.trim() || !!startDate || !!endDate;

  // ── Reusable input style ───────────────────────────────────────

  const inputSx = {
    '& .MuiOutlinedInput-root': {
      bgcolor: theme.palette.background.paper,
      borderRadius: 1.5,
      '& fieldset': { borderColor: theme.palette.divider },
      '&:hover fieldset': { borderColor: theme.palette.text.disabled },
      '&.Mui-focused fieldset': { borderColor: theme.palette.primary.main },
    },
  };

  // ── Table cell styles ──────────────────────────────────────────

  const thSx = {
    fontWeight: 600,
    fontSize: '0.75rem',
    color: theme.palette.text.secondary,
    textTransform: 'uppercase' as const,
    letterSpacing: 0.5,
    borderBottom: '2px solid',
    borderColor: theme.palette.divider,
    bgcolor: 'transparent',
    py: 1.5,
  };

  const tdSx = {
    fontSize: '0.8125rem',
    borderBottom: '1px solid',
    borderColor: theme.palette.divider,
    py: 1.25,
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* ── Header ────────────────────────────────────────────── */}
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700, color: theme.palette.text.primary }}>
          Patient List
        </Typography>
        <Typography variant="body2" sx={{ color: theme.palette.text.secondary, mt: 0.25 }}>
          View, search, and manage registered patients
        </Typography>
      </Box>

      {/* ── Filter Bar ────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
        <TextField
          size="small"
          placeholder="Search by name, mobile, or patient ID..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          sx={{ flex: '1 1 280px', minWidth: 200, ...inputSx }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ color: theme.palette.text.disabled, fontSize: 20 }} />
                </InputAdornment>
              ),
            },
          }}
        />
        <NepaliDatePicker
          label="From Date (BS)"
          value={startDate}
          onChange={setStartDate}
          size="small"
          sx={{ minWidth: 160 }}
        />
        <NepaliDatePicker
          label="To Date (BS)"
          value={endDate}
          onChange={setEndDate}
          size="small"
          sx={{ minWidth: 160 }}
        />
        <Button
          variant="contained"
          onClick={handleSearch}
          sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600, px: 2.5 }}
        >
          Search
        </Button>
        {hasActiveFilters && (
          <Button
            variant="outlined"
            color="error"
            onClick={clearFilters}
            sx={{ borderRadius: 1.5, textTransform: 'none', fontWeight: 600 }}
          >
            Clear
          </Button>
        )}
        <Button
          variant="outlined"
          onClick={loadPatients}
          startIcon={<RefreshIcon />}
          sx={{
            textTransform: 'none', fontWeight: 600, borderRadius: 1.5,
            borderColor: theme.palette.divider, color: theme.palette.text.secondary,
            '&:hover': { bgcolor: theme.palette.action.hover, borderColor: theme.palette.text.disabled },
          }}
        >
          Refresh
        </Button>
        <Typography variant="caption" sx={{ color: theme.palette.text.disabled, ml: 'auto' }}>
          {patients.length} {patients.length === 1 ? 'record' : 'records'}
        </Typography>
      </Box>

      {/* ── Loading State ─────────────────────────────────────── */}
      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 300 }}>
          <Box sx={{ textAlign: 'center' }}>
            <CircularProgress size={36} sx={{ color: theme.palette.primary.main }} />
            <Typography variant="body2" sx={{ color: theme.palette.text.secondary, mt: 2 }}>
              Loading patients...
            </Typography>
          </Box>
        </Box>
      ) : patients.length === 0 ? (
        /* ── Empty State ─────────────────────────────────────── */
        <Card sx={{ borderRadius: 2, border: '1px dashed', borderColor: theme.palette.text.disabled, bgcolor: theme.palette.background.default }}>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <Typography sx={{ fontSize: '2.5rem', mb: 1 }}>👤</Typography>
            <Typography variant="body1" sx={{ fontWeight: 600, color: theme.palette.text.secondary }}>
              No patients found
            </Typography>
            <Typography variant="body2" sx={{ color: theme.palette.text.disabled, mt: 0.5 }}>
              {searchQuery || startDate || endDate
                ? 'Try adjusting your search filters'
                : 'Register a new patient to get started'}
            </Typography>
          </CardContent>
        </Card>
      ) : (
        /* ── Patient Table ───────────────────────────────────── */
        <Card variant="outlined" sx={{ borderRadius: 2, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ ...thSx, pl: 2.5 }}>Patient</TableCell>
                  <TableCell sx={thSx}>Age/Sex</TableCell>
                  <TableCell sx={thSx}>Mobile</TableCell>
                  <TableCell sx={thSx}>Blood</TableCell>
                  <TableCell sx={{ ...thSx, pr: 2.5 }}>Registered</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {patients.map((p, idx) => (
                  <TableRow
                    key={p.id}
                    hover
                    sx={{
                      cursor: 'pointer',
                      bgcolor: idx % 2 === 1
                        ? isDark ? 'rgba(15, 23, 42, 0.3)' : 'rgba(248, 250, 252, 0.5)'
                        : 'transparent',
                      '&:hover': {
                        bgcolor: isDark ? 'rgba(30, 41, 59, 0.5)' : 'rgba(241, 245, 249, 0.7)',
                      },
                      transition: 'background-color 0.15s ease',
                    }}
                    onClick={() => setSelectedPatient(p)}
                  >
                    <TableCell sx={{ ...tdSx, pl: 2.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Avatar sx={{
                          width: 32, height: 32, fontSize: '0.75rem', fontWeight: 600,
                          bgcolor: isDark ? 'rgba(30, 58, 95, 0.6)' : theme.palette.primary.main,
                        }}>
                          {getInitials(p.firstName, p.lastName)}
                        </Avatar>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 600, color: theme.palette.text.primary }}>
                            {getPatientName(p)}
                          </Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
                            {p.patientId}
                          </Typography>
                        </Box>
                      </Box>
                    </TableCell>
                    <TableCell sx={tdSx}>
                      <Typography variant="body2" sx={{ color: theme.palette.text.primary }}>
                        {p.age} {p.ageUnit} / {p.sex}
                      </Typography>
                    </TableCell>
                    <TableCell sx={tdSx}>
                      <Typography variant="body2" sx={{ color: theme.palette.text.primary }}>
                        {p.mobile}
                      </Typography>
                    </TableCell>
                    <TableCell sx={tdSx}>
                      <Chip
                        label={p.bloodGroup || '-'}
                        size="small"
                        variant="outlined"
                        sx={{
                          borderRadius: 1, fontWeight: 500, fontSize: '0.6875rem',
                          borderColor: theme.palette.divider,
                          color: p.bloodGroup ? theme.palette.text.primary : theme.palette.text.disabled,
                        }}
                      />
                    </TableCell>
                    <TableCell sx={{ ...tdSx, pr: 2.5 }}>
                      <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
                        {formatShortDate(p.createdAt)}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}

      {/* ── Patient Detail Dialog ─────────────────────────────── */}
      <Dialog
        open={!!selectedPatient}
        onClose={() => setSelectedPatient(null)}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: 3 } } }}
      >
        <DialogTitle sx={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          fontWeight: 700, color: theme.palette.text.primary,
          borderBottom: '1px solid', borderColor: theme.palette.divider, pb: 1.5,
        }}>
          Patient Details
          <IconButton size="small" onClick={() => setSelectedPatient(null)} sx={{ color: theme.palette.text.secondary }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        {selectedPatient && (
          <DialogContent sx={{ pt: 2.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
              <Avatar sx={{
                width: 56, height: 56, fontSize: '1.25rem', fontWeight: 600,
                bgcolor: isDark ? 'rgba(30, 58, 95, 0.6)' : theme.palette.primary.main,
              }}>
                {getInitials(selectedPatient.firstName, selectedPatient.lastName)}
              </Avatar>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 600, color: theme.palette.text.primary }}>
                  {getPatientName(selectedPatient)}
                </Typography>
                <Typography variant="body2" sx={{ color: theme.palette.text.secondary }}>
                  ID: {selectedPatient.patientId}
                </Typography>
              </Box>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
              <Box>
                <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontWeight: 500, display: 'block', mb: 0.25 }}>
                  Age / Sex
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, color: theme.palette.text.primary }}>
                  {selectedPatient.age} {selectedPatient.ageUnit} / {selectedPatient.sex}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontWeight: 500, display: 'block', mb: 0.25 }}>
                  Mobile
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, color: theme.palette.text.primary }}>
                  {selectedPatient.mobile}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontWeight: 500, display: 'block', mb: 0.25 }}>
                  Blood Group
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, color: theme.palette.text.primary }}>
                  {selectedPatient.bloodGroup || '-'}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontWeight: 500, display: 'block', mb: 0.25 }}>
                  Email
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, color: theme.palette.text.primary }}>
                  {selectedPatient.email || '-'}
                </Typography>
              </Box>
              <Box sx={{ gridColumn: 'span 2' }}>
                <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontWeight: 500, display: 'block', mb: 0.25 }}>
                  Address
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, color: theme.palette.text.primary }}>
                  {selectedPatient.address || '-'}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: theme.palette.text.disabled, fontWeight: 500, display: 'block', mb: 0.25 }}>
                  Registered
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 500, color: theme.palette.text.primary }}>
                  {formatShortDate(selectedPatient.createdAt)}
                </Typography>
              </Box>
            </Box>
          </DialogContent>
        )}
      </Dialog>

      {/* ── Error Snackbar ────────────────────────────────────── */}
      <Snackbar
        open={!!error}
        autoHideDuration={5000}
        onClose={() => setError('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Box sx={{
          bgcolor: theme.palette.error.main, color: 'white',
          px: 2.5, py: 1.5, borderRadius: 2,
          fontWeight: 500, fontSize: '0.875rem',
          display: 'flex', alignItems: 'center', gap: 1,
          boxShadow: '0 8px 24px rgba(220,38,38,0.25)',
        }}>
          <span>⚠</span> {error}
        </Box>
      </Snackbar>
    </Box>
  );
}


