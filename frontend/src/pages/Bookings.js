import React, { useState } from 'react';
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
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from '@mui/material';
import {
  Search,
  FilterList,
  Receipt,
  Train,
  Schedule,
  Person
} from '@mui/icons-material';
import { useQuery } from 'react-query';
import { bookingService } from '../services/bookingService';
import { useAuth } from '../contexts/AuthContext';

const StatusChip = ({ status }) => {
  const getColor = (status) => {
    switch (status) {
      case 'confirmed': return 'success';
      case 'cancelled': return 'error';
      case 'partially_cancelled': return 'warning';
      case 'refunded': return 'info';
      default: return 'default';
    }
  };

  return (
    <Chip
      label={status.replace('_', ' ').toUpperCase()}
      color={getColor(status)}
      size="small"
    />
  );
};

const ClassChip = ({ bookingClass }) => {
  const getColor = (bookingClass) => {
    switch (bookingClass) {
      case 'AC1': return 'error';
      case 'AC2': return 'warning';
      case 'AC3': return 'info';
      case 'Sleeper': return 'success';
      case 'General': return 'default';
      default: return 'default';
    }
  };

  return (
    <Chip
      label={bookingClass}
      color={getColor(bookingClass)}
      size="small"
      variant="outlined"
    />
  );
};

export default function Bookings() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({
    status: ''
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);

  const { data, isLoading, error } = useQuery(
    ['bookings', page, filters],
    () => bookingService.getBookings({
      page,
      limit: 10,
      ...filters
    }),
    {
      keepPreviousData: true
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
    // Search functionality can be implemented here
    console.log('Searching for:', searchQuery);
  };

  const handleViewDetails = (booking) => {
    setSelectedBooking(booking);
    setDetailsDialogOpen(true);
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR'
    }).format(amount);
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const formatTime = (timeString) => {
    if (!timeString) return 'N/A';
    return new Date(timeString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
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
        Failed to load bookings. Please try again.
      </Alert>
    );
  }

  const bookings = data?.bookings || [];
  const pagination = data?.pagination || {};

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">
          My Bookings
        </Typography>
        <Button
          variant="outlined"
          startIcon={<Search />}
          onClick={handleSearch}
        >
          Search Bookings
        </Button>
      </Box>

      {/* Search and Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} md={6}>
            <Box display="flex" gap={1}>
              <TextField
                fullWidth
                size="small"
                placeholder="Search by booking ID, PNR, or train number..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              />
              <Button variant="contained" onClick={handleSearch}>
                Search
              </Button>
            </Box>
          </Grid>
          <Grid item xs={12} md={3}>
            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select
                value={filters.status}
                label="Status"
                onChange={(e) => handleFilterChange('status', e.target.value)}
              >
                <MenuItem value="">All</MenuItem>
                <MenuItem value="confirmed">Confirmed</MenuItem>
                <MenuItem value="cancelled">Cancelled</MenuItem>
                <MenuItem value="partially_cancelled">Partially Cancelled</MenuItem>
                <MenuItem value="refunded">Refunded</MenuItem>
              </Select>
            </FormControl>
          </Grid>
        </Grid>
      </Paper>

      {/* Bookings Table */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Booking Details</TableCell>
              <TableCell>Train</TableCell>
              <TableCell>Journey</TableCell>
              <TableCell>Passengers</TableCell>
              <TableCell>Fare</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {bookings.map((booking) => (
              <TableRow key={booking._id} hover>
                <TableCell>
                  <Typography variant="subtitle2" fontWeight="medium">
                    {booking.bookingId}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    PNR: {booking.pnr}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {booking.trainName}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {booking.trainNumber}
                  </Typography>
                  <ClassChip bookingClass={booking.bookingClass} />
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {booking.from.station} → {booking.to.station}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {formatDate(booking.journeyDate)} | {formatTime(booking.from.scheduledTime)} - {formatTime(booking.to.scheduledTime)}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {booking.passengers.length} passenger(s)
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {booking.passengers.map(p => p.name).join(', ')}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2" fontWeight="medium">
                    {formatCurrency(booking.fare.totalFare)}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {booking.payment.status}
                  </Typography>
                </TableCell>
                <TableCell>
                  <StatusChip status={booking.status} />
                </TableCell>
                <TableCell>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => handleViewDetails(booking)}
                  >
                    View Details
                  </Button>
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

      {/* Booking Details Dialog */}
      <Dialog open={detailsDialogOpen} onClose={() => setDetailsDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          Booking Details - {selectedBooking?.bookingId}
        </DialogTitle>
        <DialogContent>
          {selectedBooking && (
            <Grid container spacing={3}>
              {/* Train Information */}
              <Grid item xs={12}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Train Information
                    </Typography>
                    <Grid container spacing={2}>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          Train Name
                        </Typography>
                        <Typography variant="body1">
                          {selectedBooking.trainName} ({selectedBooking.trainNumber})
                        </Typography>
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          Class
                        </Typography>
                        <Typography variant="body1">
                          {selectedBooking.bookingClass}
                        </Typography>
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          Journey Date
                        </Typography>
                        <Typography variant="body1">
                          {formatDate(selectedBooking.journeyDate)}
                        </Typography>
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          PNR
                        </Typography>
                        <Typography variant="body1">
                          {selectedBooking.pnr}
                        </Typography>
                      </Grid>
                    </Grid>
                  </CardContent>
                </Card>
              </Grid>

              {/* Route Information */}
              <Grid item xs={12}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Route Information
                    </Typography>
                    <Grid container spacing={2}>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          From
                        </Typography>
                        <Typography variant="body1">
                          {selectedBooking.from.station} ({selectedBooking.from.code})
                        </Typography>
                        <Typography variant="caption" color="textSecondary">
                          Scheduled: {formatTime(selectedBooking.from.scheduledTime)}
                        </Typography>
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          To
                        </Typography>
                        <Typography variant="body1">
                          {selectedBooking.to.station} ({selectedBooking.to.code})
                        </Typography>
                        <Typography variant="caption" color="textSecondary">
                          Scheduled: {formatTime(selectedBooking.to.scheduledTime)}
                        </Typography>
                      </Grid>
                    </Grid>
                  </CardContent>
                </Card>
              </Grid>

              {/* Passenger Information */}
              <Grid item xs={12}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Passenger Information
                    </Typography>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Name</TableCell>
                          <TableCell>Age</TableCell>
                          <TableCell>Gender</TableCell>
                          <TableCell>Seat</TableCell>
                          <TableCell>Type</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {selectedBooking.passengers.map((passenger, index) => (
                          <TableRow key={index}>
                            <TableCell>{passenger.name}</TableCell>
                            <TableCell>{passenger.age}</TableCell>
                            <TableCell>{passenger.gender}</TableCell>
                            <TableCell>
                              {passenger.seatNumber ? `${passenger.coach}-${passenger.seatNumber}` : 'Not assigned'}
                            </TableCell>
                            <TableCell>{passenger.passengerType}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </Grid>

              {/* Payment Information */}
              <Grid item xs={12}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Payment Information
                    </Typography>
                    <Grid container spacing={2}>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          Base Fare
                        </Typography>
                        <Typography variant="body1">
                          {formatCurrency(selectedBooking.fare.baseFare)}
                        </Typography>
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          Taxes
                        </Typography>
                        <Typography variant="body1">
                          {formatCurrency(selectedBooking.fare.taxes)}
                        </Typography>
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          Total Fare
                        </Typography>
                        <Typography variant="h6" color="primary">
                          {formatCurrency(selectedBooking.fare.totalFare)}
                        </Typography>
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          Payment Method
                        </Typography>
                        <Typography variant="body1">
                          {selectedBooking.payment.method.replace('_', ' ').toUpperCase()}
                        </Typography>
                      </Grid>
                    </Grid>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailsDialogOpen(false)}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* No data message */}
      {bookings.length === 0 && (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Receipt sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
          <Typography variant="h6" color="textSecondary">
            No bookings found
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Your booking history will appear here
          </Typography>
        </Paper>
      )}
    </Box>
  );
}