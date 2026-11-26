import { useState, useEffect, useCallback, Fragment } from 'react';
import { useTheme } from '@mui/material/styles';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid2';
import Chip from '@mui/material/Chip';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import CircularProgress from '@mui/material/CircularProgress';
import ScienceIcon from '@mui/icons-material/Science';
import TimelineIcon from '@mui/icons-material/Timeline';
import PeopleIcon from '@mui/icons-material/People';
import BiotechIcon from '@mui/icons-material/Biotech';
import BusinessIcon from '@mui/icons-material/Business';
import MedicalInformationIcon from '@mui/icons-material/MedicalInformation';
import DashboardIcon from '@mui/icons-material/Dashboard';
import PrecisionManufacturingIcon from '@mui/icons-material/PrecisionManufacturing';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp';
import Collapse from '@mui/material/Collapse';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import Button from '@mui/material/Button';
import { monitoringApi, monitoringDashboardApi } from '../lib/api-settings';
import { formatNPR } from '../lib/utils';
import { downloadFile } from '../lib/download';

interface TabPanelProps { children: React.ReactNode; value: number; index: number; }
function TabPanel({ children, value, index }: TabPanelProps) {
  return value === index ? <Box sx={{ pt: 2 }}>{children}</Box> : null;
}

export default function MonitoringPage() {
  const theme = useTheme();
  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>({});
  const [dashboardDateRange, setDashboardDateRange] = useState({ start: '', end: '' });
  const [expandedDepts, setExpandedDepts] = useState<Record<string, boolean>>({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    const { start, end } = dashboardDateRange;
    try {
      const [testCounts, tat, patientDelta, culture, deptCollection, analyzerPerf, diagnosis, dashData, dashSummary, dashDept, dashTestDetails] = await Promise.all([
        monitoringApi.getTestCounts(),
        monitoringApi.getTatReport(),
        monitoringApi.getPatientDelta(),
        monitoringApi.getCultureReport(),
        monitoringApi.getDeptCollection(),
        monitoringApi.getAnalyzerPerformance(),
        monitoringApi.getDiagnosisAnalysis(),
        monitoringDashboardApi.list({ startDate: start || undefined, endDate: end || undefined }),
        monitoringDashboardApi.getSummary({ startDate: start || undefined, endDate: end || undefined }),
        monitoringDashboardApi.getByDepartment({ startDate: start || undefined, endDate: end || undefined }),
        monitoringDashboardApi.getTestDetails({ startDate: start || undefined, endDate: end || undefined }),
      ]);
      setData({
        testCounts: testCounts.data,
        tat: tat.data,
        patientDelta: patientDelta.data,
        culture: culture.data,
        deptCollection: deptCollection.data,
        diagnosis: diagnosis.data,
        analyzerPerf: analyzerPerf.data,
        dashData: dashData.data,
        dashSummary: dashSummary.data,
        dashDept: dashDept.data,
        dashTestDetails: dashTestDetails.data,
      });
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, [dashboardDateRange.start, dashboardDateRange.end]);

  useEffect(() => { loadAll(); }, [loadAll]);

  const handleDashboardExport = async () => {
    const { start, end } = dashboardDateRange;
    const suffix = start && end ? `${start}_${end}` : 'all_time';
    try {
      // Authenticated blob download (window.open hit the SPA, not the API)
      await downloadFile('/monitoring-dashboard/csv', `monitoring-dashboard-${suffix}.csv`, {
        startDate: start || undefined,
        endDate: end || undefined,
      });
    } catch {
      // the global API error toast already reports the failure
    }
  };

  const thSx = { fontWeight: 700, fontSize: '0.625rem', textTransform: 'uppercase', color: theme.palette.text.secondary, bgcolor: '#F8FAFC' };
  const tdSx = { fontSize: '0.6875rem', py: 0.5 };

  const tabs = [
    { label: 'Dashboard', icon: <DashboardIcon sx={{ fontSize: 16 }} /> },
    { label: 'Test Counts', icon: <ScienceIcon sx={{ fontSize: 16 }} /> },
    { label: 'TAT Report', icon: <TimelineIcon sx={{ fontSize: 16 }} /> },
    { label: 'Patient Delta', icon: <PeopleIcon sx={{ fontSize: 16 }} /> },
    { label: 'Culture Report', icon: <BiotechIcon sx={{ fontSize: 16 }} /> },
    { label: 'Analyzer Stats', icon: <PrecisionManufacturingIcon sx={{ fontSize: 16 }} /> },
    { label: 'Dept Collection', icon: <BusinessIcon sx={{ fontSize: 16 }} /> },
    { label: 'Diagnosis Analysis', icon: <MedicalInformationIcon sx={{ fontSize: 16 }} /> },
  ];

  const d = data as any;

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Monitoring</Typography>
          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>
            Lab performance metrics and analytics reports
          </Typography>
        </Box>
      </Box>

      <Card sx={{ borderRadius: 2.5 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}
          sx={{ minHeight: 40, borderBottom: '1px solid', borderColor: theme.palette.divider,
            '& .MuiTab-root': { minHeight: 40, py: 0.75, textTransform: 'none', fontSize: '0.75rem', fontWeight: 600 } }}>
          {tabs.map((t, i) => (
            <Tab key={i} icon={t.icon} iconPosition="start" label={t.label} />
          ))}
        </Tabs>

        <CardContent sx={{ minHeight: 300 }}>
          {loading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress size={28} /></Box>
          ) : (
            <>
              {/* ── Tab 0: Dashboard (daily aggregated view) ── */}
              <TabPanel value={tab} index={0}>
                {/* Date Filter */}
                <Box sx={{ display: 'flex', gap: 1.5, mb: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                  <TextField
                    label="From"
                    type="date"
                    size="small"
                    value={dashboardDateRange.start}
                    onChange={(e) => setDashboardDateRange(prev => ({ ...prev, start: e.target.value }))}
                    slotProps={{ inputLabel: { shrink: true } }}
                    sx={{ maxWidth: 180, '& input': { fontSize: '0.75rem' } }}
                  />
                  <TextField
                    label="To"
                    type="date"
                    size="small"
                    value={dashboardDateRange.end}
                    onChange={(e) => setDashboardDateRange(prev => ({ ...prev, end: e.target.value }))}
                    slotProps={{ inputLabel: { shrink: true } }}
                    sx={{ maxWidth: 180, '& input': { fontSize: '0.75rem' } }}
                  />
                  <Button
                    variant="contained"
                    size="small"
                    onClick={() => loadAll()}
                    sx={{ textTransform: 'none', fontSize: '0.75rem' }}
                  >
                    Apply
                  </Button>
                  {(dashboardDateRange.start || dashboardDateRange.end) && (
                    <Button
                      variant="text"
                      size="small"
                      onClick={() => setDashboardDateRange({ start: '', end: '' })}
                      sx={{ textTransform: 'none', fontSize: '0.75rem' }}
                    >
                      Clear
                    </Button>
                  )}
                </Box>

                {d.dashSummary && d.dashSummary.length > 0 && (
                  <Box>
                    {/* Summary KPI Cards */}
                    <Grid container spacing={1.5} sx={{ mb: 2 }}>
                      <Grid size={{ xs: 6, md: 2 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: theme.palette.primary.main }}>{d.dashSummary[0]?.total_tests ?? '—'}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Total Tests</Typography>
                        </Card>
                      </Grid>
                      <Grid size={{ xs: 6, md: 2 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#166534' }}>{d.dashSummary[0]?.total_completed ?? '—'}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Completed</Typography>
                        </Card>
                      </Grid>
                      <Grid size={{ xs: 6, md: 2 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#92400E' }}>{d.dashSummary[0]?.total_pending ?? '—'}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Pending</Typography>
                        </Card>
                      </Grid>
                      <Grid size={{ xs: 6, md: 2 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#7C3AED' }}>{formatNPR(d.dashSummary[0]?.total_revenue ?? 0)}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Revenue</Typography>
                        </Card>
                      </Grid>
                      <Grid size={{ xs: 6, md: 2 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#2563EB' }}>{d.dashSummary[0]?.department_count ?? '—'}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Departments</Typography>
                        </Card>
                      </Grid>
                      <Grid size={{ xs: 6, md: 2 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#0891B2' }}>{d.dashSummary[0]?.day_count ?? '—'}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Days</Typography>
                        </Card>
                      </Grid>
                    </Grid>

                    {/* Department Summary Table */}
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', color: theme.palette.text.secondary }}>
                        Per-Department Summary
                      </Typography>
                      <Chip
                        icon={<FileDownloadIcon sx={{ fontSize: 14 }} />}
                        label="Export CSV"
                        size="small"
                        clickable
                        onClick={handleDashboardExport}
                        sx={{ fontWeight: 600, fontSize: '0.7rem' }}
                      />
                    </Box>
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell sx={{ ...thSx, width: 30 }} />
                            <TableCell sx={thSx}>Department</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Tests</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Completed</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Pending</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Completion Rate</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Revenue (NPR)</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {(d.dashDept || []).map((dept: any) => {
                            const rate = dept.total_tests > 0
                              ? Math.round((dept.total_completed / dept.total_tests) * 100)
                              : 0;
                            const isExpanded = !!expandedDepts[dept.department_id];
                            const deptDetails = (d.dashTestDetails || []).find(
                              (dd: any) => dd.departmentId === dept.department_id
                            );
                            const hasTests = deptDetails?.tests?.length > 0;
                            return (
                              <Fragment key={dept.department_id}>
                                <TableRow
                                  hover
                                  sx={{ cursor: hasTests ? 'pointer' : 'default', '&:hover': { bgcolor: 'action.hover' } }}
                                  onClick={() => {
                                    if (hasTests) {
                                      setExpandedDepts(prev => ({
                                        ...prev,
                                        [dept.department_id]: !prev[dept.department_id],
                                      }));
                                    }
                                  }}
                                >
                                  <TableCell sx={{ ...tdSx, width: 30 }}>
                                    {hasTests && (
                                      <IconButton size="small" sx={{ p: 0.25 }}>
                                        {isExpanded ? (
                                          <KeyboardArrowUpIcon sx={{ fontSize: 16 }} />
                                        ) : (
                                          <KeyboardArrowDownIcon sx={{ fontSize: 16 }} />
                                        )}
                                      </IconButton>
                                    )}
                                  </TableCell>
                                  <TableCell sx={{ ...tdSx, fontWeight: 600 }}>{dept.department_name}</TableCell>
                                  <TableCell sx={{ ...tdSx, textAlign: 'right', fontWeight: 600 }}>{dept.total_tests}</TableCell>
                                  <TableCell sx={{ ...tdSx, textAlign: 'right', color: '#166534' }}>{dept.total_completed}</TableCell>
                                  <TableCell sx={{ ...tdSx, textAlign: 'right', color: '#92400E' }}>{dept.total_pending}</TableCell>
                                  <TableCell sx={{ ...tdSx, textAlign: 'right', fontWeight: 600, fontFamily: 'monospace' }}>{rate}%</TableCell>
                                  <TableCell sx={{ ...tdSx, textAlign: 'right', fontFamily: 'monospace', fontWeight: 700, color: theme.palette.primary.main }}>
                                    {formatNPR(dept.total_revenue)}
                                  </TableCell>
                                </TableRow>
                                {/* Expanded row — individual test breakdown */}
                                {hasTests && (
                                  <TableRow>
                                    <TableCell sx={{ p: 0 }} colSpan={7}>
                                      <Collapse in={isExpanded} timeout={200} unmountOnExit>
                                        <Box sx={{ py: 1, px: 2, bgcolor: '#F8FAFC' }}>
                                          <Typography sx={{ fontWeight: 700, fontSize: '0.65rem', textTransform: 'uppercase', color: theme.palette.text.secondary, mb: 0.5 }}>
                                            Tests in {dept.department_name}
                                          </Typography>
                                          <Table size="small">
                                            <TableHead>
                                              <TableRow>
                                                <TableCell sx={{ ...thSx, border: 'none', pl: 2 }}>Test Name</TableCell>
                                                <TableCell sx={{ ...thSx, border: 'none', textAlign: 'right' }}>Code</TableCell>
                                                <TableCell sx={{ ...thSx, border: 'none', textAlign: 'right' }}>Total</TableCell>
                                                <TableCell sx={{ ...thSx, border: 'none', textAlign: 'right' }}>Completed</TableCell>
                                                <TableCell sx={{ ...thSx, border: 'none', textAlign: 'right' }}>Revenue</TableCell>
                                              </TableRow>
                                            </TableHead>
                                            <TableBody>
                                              {deptDetails.tests.map((test: any) => (
                                                <TableRow key={test.testId}>
                                                  <TableCell sx={{ ...tdSx, border: 'none', pl: 2, fontWeight: 600, fontSize: '0.65rem' }}>
                                                    {test.testName}
                                                  </TableCell>
                                                  <TableCell sx={{ ...tdSx, border: 'none', textAlign: 'right', fontFamily: 'monospace', fontSize: '0.6rem' }}>
                                                    {test.testCode}
                                                  </TableCell>
                                                  <TableCell sx={{ ...tdSx, border: 'none', textAlign: 'right', fontWeight: 600, fontSize: '0.65rem' }}>
                                                    {test.count}
                                                  </TableCell>
                                                  <TableCell sx={{ ...tdSx, border: 'none', textAlign: 'right', color: '#166534', fontSize: '0.65rem' }}>
                                                    {test.completed}
                                                  </TableCell>
                                                  <TableCell sx={{ ...tdSx, border: 'none', textAlign: 'right', fontFamily: 'monospace', fontWeight: 600, fontSize: '0.65rem' }}>
                                                    {formatNPR(test.revenue)}
                                                  </TableCell>
                                                </TableRow>
                                              ))}
                                            </TableBody>
                                          </Table>
                                        </Box>
                                      </Collapse>
                                    </TableCell>
                                  </TableRow>
                                )}
                              </Fragment>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </TableContainer>

                    {/* Daily detail table */}
                    {d.dashData && d.dashData.length > 0 && (
                      <Box sx={{ mt: 2.5 }}>
                        <Typography sx={{ fontWeight: 700, fontSize: '0.75rem', mb: 1, textTransform: 'uppercase', color: theme.palette.text.secondary }}>
                          Daily Breakdown
                        </Typography>
                        <TableContainer sx={{ maxHeight: 400 }}>
                          <Table size="small" stickyHeader>
                            <TableHead>
                              <TableRow>
                                <TableCell sx={thSx}>Date</TableCell>
                                <TableCell sx={thSx}>Department</TableCell>
                                <TableCell sx={{ ...thSx, textAlign: 'right' }}>Tests</TableCell>
                                <TableCell sx={{ ...thSx, textAlign: 'right' }}>Completed</TableCell>
                                <TableCell sx={{ ...thSx, textAlign: 'right' }}>Pending</TableCell>
                                <TableCell sx={{ ...thSx, textAlign: 'right' }}>Revenue</TableCell>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {d.dashData.map((row: any, i: number) => {
                                const dt = row.date ? new Date(row.date).toLocaleDateString() : '—';
                                return (
                                  <TableRow key={i} hover>
                                    <TableCell sx={{ ...tdSx, fontFamily: 'monospace', fontWeight: 600 }}>{dt}</TableCell>
                                    <TableCell sx={{ ...tdSx, fontWeight: 600 }}>{row.department_name}</TableCell>
                                    <TableCell sx={{ ...tdSx, textAlign: 'right' }}>{row.test_count}</TableCell>
                                    <TableCell sx={{ ...tdSx, textAlign: 'right', color: '#166534' }}>{row.completed_count}</TableCell>
                                    <TableCell sx={{ ...tdSx, textAlign: 'right', color: '#92400E' }}>{row.pending_count}</TableCell>
                                    <TableCell sx={{ ...tdSx, textAlign: 'right', fontFamily: 'monospace', fontWeight: 600 }}>{formatNPR(row.revenue)}</TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      </Box>
                    )}
                  </Box>
                )}
              </TabPanel>

              {/* ── Tab 1: Test Counts ── */}
              <TabPanel value={tab} index={1}>
                {d.testCounts && (
                  <Box>
                    <Grid container spacing={1.5} sx={{ mb: 2 }}>
                      <Grid size={{ xs: 4 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: theme.palette.primary.main }}>{d.testCounts.totalTests}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Total Tests</Typography>
                        </Card>
                      </Grid>
                      <Grid size={{ xs: 4 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#166534' }}>{d.testCounts.dispatched}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Completed</Typography>
                        </Card>
                      </Grid>
                      <Grid size={{ xs: 4 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#92400E' }}>{d.testCounts.pending}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Pending</Typography>
                        </Card>
                      </Grid>
                    </Grid>
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell sx={thSx}>Department</TableCell>
                            <TableCell sx={thSx}>Tests</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Count</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {Object.entries(d.testCounts.byDepartment || {}).map(([dept, info]: any) => (
                            <TableRow key={dept} hover>
                              <TableCell sx={{ ...tdSx, fontWeight: 600 }}>{dept}</TableCell>
                              <TableCell sx={tdSx}>{info.tests.join(', ')}</TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right', fontWeight: 600 }}>{info.count}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>
                )}
              </TabPanel>

              {/* ── Tab 2: TAT Report ── */}
              <TabPanel value={tab} index={2}>
                {d.tat && (
                  <Box>
                    <Grid container spacing={1.5} sx={{ mb: 2 }}>
                      <Grid size={{ xs: 6 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: theme.palette.primary.main }}>{d.tat.totalDispatched}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Dispatched Tests</Typography>
                        </Card>
                      </Grid>
                      <Grid size={{ xs: 6 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#7C3AED' }}>{d.tat.averageTatHours}h</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Avg TAT (hours)</Typography>
                        </Card>
                      </Grid>
                    </Grid>
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell sx={thSx}>Test</TableCell>
                            <TableCell sx={thSx}>Department</TableCell>
                            <TableCell sx={thSx}>Collected</TableCell>
                            <TableCell sx={thSx}>Dispatched</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>TAT (hrs)</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {(d.tat.entries || []).slice(0, 20).map((e: any, i: number) => (
                            <TableRow key={i} hover>
                              <TableCell sx={{ ...tdSx, fontWeight: 600 }}>{e.testName}</TableCell>
                              <TableCell sx={tdSx}>{e.department}</TableCell>
                              <TableCell sx={tdSx}>{e.collectedAt ? new Date(e.collectedAt).toLocaleDateString() : '—'}</TableCell>
                              <TableCell sx={tdSx}>{e.dispatchedAt ? new Date(e.dispatchedAt).toLocaleDateString() : '—'}</TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right', fontFamily: 'monospace', fontWeight: 600 }}>{e.tatHours}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>
                )}
              </TabPanel>

              {/* ── Tab 3: Patient Delta ── */}
              <TabPanel value={tab} index={3}>
                {d.patientDelta && (
                  <Box>
                    <Grid container spacing={1.5} sx={{ mb: 2 }}>
                      <Grid size={{ xs: 4 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: theme.palette.primary.main }}>{d.patientDelta.totalPatients}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Total Patients</Typography>
                        </Card>
                      </Grid>
                      <Grid size={{ xs: 4 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#166534' }}>{d.patientDelta.returningPatients}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Returning</Typography>
                        </Card>
                      </Grid>
                      <Grid size={{ xs: 4 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#2563EB' }}>{d.patientDelta.newPatients}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>New</Typography>
                        </Card>
                      </Grid>
                    </Grid>
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell sx={thSx}>Patient</TableCell>
                            <TableCell sx={thSx}>Patient ID</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Visits</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Tests</TableCell>
                            <TableCell sx={thSx}>Last Visit</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {(d.patientDelta.entries || []).slice(0, 20).map((e: any, i: number) => (
                            <TableRow key={i} hover>
                              <TableCell sx={{ ...tdSx, fontWeight: 600 }}>
                                {e.patient?.firstName} {e.patient?.lastName}
                              </TableCell>
                              <TableCell sx={{ ...tdSx, fontFamily: 'monospace' }}>{e.patient?.patientId}</TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right', fontWeight: 600 }}>{e.visitCount}</TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right' }}>{e.totalBills}</TableCell>
                              <TableCell sx={tdSx}>{new Date(e.lastVisit).toLocaleDateString()}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>
                )}
              </TabPanel>

              {/* ── Tab 4: Culture Report ── */}
              <TabPanel value={tab} index={4}>
                {d.culture && (
                  <Box>
                    <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5, mb: 2 }}>
                      <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: theme.palette.primary.main }}>{d.culture.totalCultures}</Typography>
                      <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Total Cultures</Typography>
                    </Card>
                    <Typography sx={{ fontWeight: 700, fontSize: '0.75rem', mb: 1, textTransform: 'uppercase', color: theme.palette.text.secondary }}>
                      Organism Prevalence
                    </Typography>
                    <TableContainer sx={{ mb: 2 }}>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell sx={thSx}>Organism</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Count</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Sensitive</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Resistant</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {(d.culture.organismPrevalence || []).map((o: any, i: number) => (
                            <TableRow key={i} hover>
                              <TableCell sx={{ ...tdSx, fontWeight: 600 }}>{o.name}</TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right', fontWeight: 600 }}>{o.count}</TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right', color: '#166534' }}>{o.sensitive}</TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right', color: '#991B1B' }}>{o.resistant}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                    <Typography sx={{ fontWeight: 700, fontSize: '0.75rem', mb: 1, textTransform: 'uppercase', color: theme.palette.text.secondary }}>
                      Growth Distribution
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                      {Object.entries(d.culture.growthDistribution || {}).map(([growth, count]: any) => (
                        <Chip key={growth} label={`${growth}: ${count}`} size="small" sx={{ fontWeight: 600 }} />
                      ))}
                    </Box>
                  </Box>
                )}
              </TabPanel>

              {/* ── Tab 5: Analyzer Performance ── */}
              <TabPanel value={tab} index={5}>
                {d.analyzerPerf && (
                  <Box>
                    {/* KPI Cards */}
                    <Grid container spacing={1.5} sx={{ mb: 2 }}>
                      <Grid size={{ xs: 3 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: theme.palette.primary.main }}>{d.analyzerPerf.totalAnalyzers}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Total Analyzers</Typography>
                        </Card>
                      </Grid>
                      <Grid size={{ xs: 3 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#166534' }}>{d.analyzerPerf.activeAnalyzers}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Active</Typography>
                        </Card>
                      </Grid>
                      <Grid size={{ xs: 3 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#7C3AED' }}>{d.analyzerPerf.totalMappings}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Analyte Mappings</Typography>
                        </Card>
                      </Grid>
                      <Grid size={{ xs: 3 }}>
                        <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5 }}>
                          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#0891B2' }}>{d.analyzerPerf.totalResults}</Typography>
                          <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Results Processed</Typography>
                        </Card>
                      </Grid>
                    </Grid>

                    {/* Analyzer detail table */}
                    <Typography sx={{ fontWeight: 700, fontSize: '0.75rem', mb: 1, textTransform: 'uppercase', color: theme.palette.text.secondary }}>
                      Analyzer Performance Details
                    </Typography>
                    <TableContainer sx={{ mb: 2 }}>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell sx={thSx}>Code</TableCell>
                            <TableCell sx={thSx}>Name</TableCell>
                            <TableCell sx={thSx}>Department</TableCell>
                            <TableCell sx={thSx}>Interface</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Mappings</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Results</TableCell>
                            <TableCell sx={thSx}>Status</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {(d.analyzerPerf.analyzers || []).map((a: any) => (
                            <TableRow key={a.id} hover>
                              <TableCell sx={{ ...tdSx, fontFamily: 'monospace', fontWeight: 700 }}>
                                <Chip label={a.code} size="small" sx={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '0.7rem' }} />
                              </TableCell>
                              <TableCell sx={{ ...tdSx, fontWeight: 600 }}>{a.name}</TableCell>
                              <TableCell sx={tdSx}>{a.department?.name || '-'}</TableCell>
                              <TableCell sx={tdSx}>
                                <Chip label={a.interfaceType} size="small" variant="outlined" sx={{ fontSize: '0.65rem' }} />
                              </TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right', fontWeight: 600 }}>{a.mappingCount}</TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right', fontWeight: 600, color: theme.palette.primary.main }}>{a.resultCount}</TableCell>
                              <TableCell sx={tdSx}>
                                <Chip label={a.isActive ? 'Active' : 'Inactive'} size="small"
                                  color={a.isActive ? 'success' : 'default'} sx={{ fontSize: '0.65rem', fontWeight: 600 }} />
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>

                    {/* Analyte codes by analyzer */}
                    <Typography sx={{ fontWeight: 700, fontSize: '0.75rem', mb: 1, textTransform: 'uppercase', color: theme.palette.text.secondary }}>
                      Analyte Codes & Mappings
                    </Typography>
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell sx={thSx}>Analyzer</TableCell>
                            <TableCell sx={thSx}>Analyte Code</TableCell>
                            <TableCell sx={thSx}>Mapped Parameter</TableCell>
                            <TableCell sx={thSx}>Ref. Range</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {(d.analyzerPerf.analyzers || []).filter((a: any) => a.analyteCodes?.length > 0).flatMap((a: any) =>
                            a.analyteCodes.map((m: any, mi: number) => (
                              <TableRow key={`${a.id}-${mi}`} hover sx={{ '&:hover': { bgcolor: 'action.hover' } }}>
                                {mi === 0 && (
                                  <TableCell sx={{ ...tdSx, fontWeight: 600, borderBottom: 'none' }} rowSpan={a.analyteCodes.length}>
                                    {a.name} <Typography variant="caption" sx={{ fontFamily: 'monospace', color: theme.palette.text.secondary }}>({a.code})</Typography>
                                  </TableCell>
                                )}
                                <TableCell sx={{ ...tdSx, fontFamily: 'monospace', fontWeight: 700 }}>
                                  <Chip label={m.code} size="small" sx={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '0.7rem' }} />
                                </TableCell>
                                <TableCell sx={{ ...tdSx, fontWeight: 600 }}>{m.parameterName}</TableCell>
                                <TableCell sx={{ ...tdSx, fontFamily: 'monospace', fontSize: '0.7rem', color: theme.palette.text.secondary }}>{m.referenceRange || '-'}</TableCell>
                              </TableRow>
                            ))
                          )}
                          {(!d.analyzerPerf.analyzers || d.analyzerPerf.analyzers.every((a: any) => !a.analyteCodes?.length)) && (
                            <TableRow>
                              <TableCell colSpan={4} align="center" sx={{ py: 3, color: theme.palette.text.disabled, fontStyle: 'italic' }}>
                                No analyte mappings configured. Go to Settings → Analyzers to set up mappings.
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>
                )}
              </TabPanel>

              {/* ── Tab 6: Dept Collection ── */}
              <TabPanel value={tab} index={6}>
                {d.deptCollection && (
                  <Box>
                    <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5, mb: 2 }}>
                      <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: theme.palette.primary.main }}>{d.deptCollection.totalCollected}</Typography>
                      <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Total Collected Samples</Typography>
                    </Card>
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell sx={thSx}>Department</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Samples</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Revenue</TableCell>
                            <TableCell sx={thSx}>Tests</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {(d.deptCollection.departments || []).map((dept: any) => (
                            <TableRow key={dept.departmentId} hover>
                              <TableCell sx={{ ...tdSx, fontWeight: 600 }}>{dept.departmentName}</TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right', fontWeight: 600 }}>{dept.count}</TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right', fontFamily: 'monospace', color: theme.palette.primary.main, fontWeight: 600 }}>
                                {formatNPR(dept.totalRevenue)}
                              </TableCell>
                              <TableCell sx={tdSx}>{dept.tests.join(', ')}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>
                )}
              </TabPanel>

              {/* ── Tab 6: Diagnosis Analysis ── */}
              <TabPanel value={tab} index={6}>
                {d.diagnosis && (
                  <Box>
                    <Card variant="outlined" sx={{ borderRadius: 2, textAlign: 'center', py: 1.5, mb: 2 }}>
                      <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: theme.palette.primary.main }}>{d.diagnosis.totalDiagnoses}</Typography>
                      <Typography variant="caption" sx={{ color: theme.palette.text.secondary }}>Distinct Diagnoses</Typography>
                    </Card>
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell sx={thSx}>Diagnosis</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Patients</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Male</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Female</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Avg Age</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Visits</TableCell>
                            <TableCell sx={{ ...thSx, textAlign: 'right' }}>Revenue</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {(d.diagnosis.entries || []).slice(0, 30).map((e: any, i: number) => (
                            <TableRow key={i} hover>
                              <TableCell sx={{ ...tdSx, fontWeight: 600, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.diagnosis}</TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right', fontWeight: 600 }}>{e.count}</TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right', color: '#2563EB' }}>{e.male}</TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right', color: '#DB2777' }}>{e.female}</TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right' }}>{e.avgAge}</TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right' }}>{e.totalVisits}</TableCell>
                              <TableCell sx={{ ...tdSx, textAlign: 'right', fontFamily: 'monospace', fontWeight: 600 }}>{formatNPR(e.totalRevenue)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Box>
                )}
              </TabPanel>
            </>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
