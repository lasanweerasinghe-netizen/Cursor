import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  TextField,
  FormControl,
  InputLabel,
  Select,
  Pagination,
  CircularProgress,
  Alert,
  Button,
  Grid,
  Card,
  CardContent,
  List,
  ListItem,
  ListItemText,
  Divider
} from '@mui/material';
import {
  Train,
  Schedule,
  Warning,
  CheckCircle,
  Cancel,
  FilterList,
  Refresh
} from '@mui/icons-material';
import { useQuery } from 'react-query';
import { trainUpdateService } from '../services/trainUpdateService';
import { useAuth } from '../contexts/AuthContext';

const StatusChip = ({ status, delayMinutes }) => {
  const getColor = (status) => {
    switch (status) {
      case 'on_time': return 'success';
      case 'delayed': return 'warning';
      case 'cancelled': return 'error';
      case 'rescheduled': return 'info';
      case 'boarding': return 'primary';
      default: return 'default';
    }
  };

  const getIcon = (status) => {
    switch (status) {
      case 'on_time': return <CheckCircle />;
      case 'delayed': return <Schedule />;
      case 'cancelled': return <Cancel />;
      case 'rescheduled': return <Warning />;
      case 'boarding': return <Train />;
      default: return <Train />;
    }
  };

  return (
    <Chip
      icon={getIcon(status)}
      label={status === 'delayed' ? `Delayed ${delayMinutes}m` : status.replace('_', ' ').toUpperCase()}
      color={getColor(status)}
      size="small"
    />
  );
};

const AnnouncementCard = ({ announcement }) => (
  <Card variant="outlined" sx={{ mb: 1 }}>
    <CardContent sx={{ py: 1 }}>
      <Typography variant="body2" paragraph>
        {announcement.message}
      </Typography>
      <Box display="flex" justifyContent="space-between" alignItems="center">
        <Chip
          label={announcement.priority.toUpperCase()}
          size="small"
          color={announcement.priority === 'high' ? 'error' : announcement.priority === 'medium' ? 'warning' : 'success'}
          variant="outlined"
        />
        <Typography variant="caption" color="textSecondary">
          {new Date(announcement.timestamp).toLocaleTimeString()}
        </Typography>
      </Box>
    </CardContent>
  </Card>
);

export default function TrainUpdates() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({
    trainNumber: '',
    from: '',
    to: '',
    status: ''
  });
  const [searchQuery, setSearchQuery] = useState('');

  const { data, isLoading, error, refetch } = useQuery(
    ['trainUpdates', page, filters],
    () => trainUpdateService.getTrainUpdates({
      page,
      limit: 20,
      ...filters
    }),
    {
      keepPreviousData: true,
      refetchInterval: 30000, // Refetch every 30 seconds
    }
  );

  const { data: delayStats } = useQuery(
    'delayStats',
    trainUpdateService.getDelayStats,
    {
      enabled: user?.role !== 'passenger'
    }
  );

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value
    }));
    setPage(1);
  };

  const handleSearch = () => {
    if (searchQuery.trim()) {
      handleFilterChange('trainNumber', searchQuery.trim());
    }
  };

  const formatTime = (timeString) => {
    if (!timeString) return 'N/A';
    return new Date(timeString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error">
        Failed to load train updates. Please try again.
      </Alert>
    );
  }

  const trainUpdates = data?.trainUpdates || [];
  const pagination = data?.pagination || {};

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">
          Train Updates
        </Typography>
        <Button
          variant="outlined"
          startIcon={<Refresh />}
          onClick={() => refetch()}
        >
          Refresh
        </Button>
      </Box>

      {/* Search and Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={4}>
            <Box display="flex" gap={1}>
              <TextField
                fullWidth
                size="small"
                placeholder="Search by train number..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              />
              <Button variant="contained" onClick={handleSearch}>
                Search
              </Button>
            </Box>
          </Grid>
          <Grid item xs={12} md={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select
                value={filters.status}
                label="Status"
                onChange={(e) => handleFilterChange('status', e.target.value)}
              >
                <MenuItem value="">All</MenuItem>
                <MenuItem value="on_time">On Time</MenuItem>
                <MenuItem value="delayed">Delayed</MenuItem>
                <MenuItem value="cancelled">Cancelled</MenuItem>
                <MenuItem value="rescheduled">Rescheduled</MenuItem>
                <MenuItem value="boarding">Boarding</MenuItem>
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={2}>
            <TextField
              fullWidth
              size="small"
              label="From Station"
              value={filters.from}
              onChange={(e) => handleFilterChange('from', e.target.value)}
            />
          </Grid>
          <Grid item xs={12} md={2}>
            <TextField
              fullWidth
              size="small"
              label="To Station"
              value={filters.to}
              onChange={(e) => handleFilterChange('to', e.target.value)}
            />
          </Grid>
        </Grid>
      </Paper>

      {/* Delay Statistics (for executives) */}
      {user?.role !== 'passenger' && delayStats && (
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={12} md={3}>
            <Card>
              <CardContent>
                <Typography variant="h6" color="primary">
                  {delayStats.summary?.totalTrains || 0}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  Total Trains
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={3}>
            <Card>
              <CardContent>
                <Typography variant="h6" color="warning.main">
                  {delayStats.summary?.delayedTrains || 0}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  Delayed Trains
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={3}>
            <Card>
              <CardContent>
                <Typography variant="h6" color="error.main">
                  {delayStats.summary?.cancelledTrains || 0}
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  Cancelled Trains
                </Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={3}>
            <Card>
              <CardContent>
                <Typography variant="h6" color="success.main">
                  {delayStats.summary?.onTimePercentage || 0}%
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  On Time
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Train Updates Table */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Train</TableCell>
              <TableCell>Route</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Current Location</TableCell>
              <TableCell>Last Updated</TableCell>
              <TableCell>Announcements</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {trainUpdates.map((train) => (
              <TableRow key={train._id} hover>
                <TableCell>
                  <Typography variant="subtitle2" fontWeight="medium">
                    {train.trainName}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {train.trainNumber}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {train.route.from.station} → {train.route.to.station}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {formatTime(train.route.from.scheduledTime)} - {formatTime(train.route.to.scheduledTime)}
                  </Typography>
                </TableCell>
                <TableCell>
                  <StatusChip status={train.status} delayMinutes={train.delayMinutes} />
                </TableCell>
                <TableCell>
                  {train.currentLocation ? (
                    <Box>
                      <Typography variant="body2">
                        {train.currentLocation.station}
                      </Typography>
                      <Typography variant="caption" color="textSecondary">
                        Platform {train.currentLocation.platform}
                      </Typography>
                    </Box>
                  ) : (
                    <Typography variant="body2" color="textSecondary">
                      N/A
                    </Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {formatTime(train.lastUpdated)}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {formatDate(train.lastUpdated)}
                  </Typography>
                </TableCell>
                <TableCell>
                  {train.announcements && train.announcements.length > 0 ? (
                    <Box maxHeight={100} overflow="auto">
                      {train.announcements.slice(0, 2).map((announcement, index) => (
                        <AnnouncementCard key={index} announcement={announcement} />
                      ))}
                      {train.announcements.length > 2 && (
                        <Typography variant="caption" color="textSecondary">
                          +{train.announcements.length - 2} more
                        </Typography>
                      )}
                    </Box>
                  ) : (
                    <Typography variant="body2" color="textSecondary">
                      No announcements
                    </Typography>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <Box display="flex" justifyContent="center" mt={3}>
          <Pagination
            count={pagination.totalPages}
            page={page}
            onChange={(event, value) => setPage(value)}
            color="primary"
          />
        </Box>
      )}

      {/* No data message */}
      {trainUpdates.length === 0 && (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Train sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
          <Typography variant="h6" color="textSecondary">
            No train updates found
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Try adjusting your search criteria
          </Typography>
        </Paper>
      )}
    </Box>
  );
}