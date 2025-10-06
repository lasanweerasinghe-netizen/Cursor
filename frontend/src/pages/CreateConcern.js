import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Paper,
  TextField,
  Button,
  Typography,
  Box,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  CircularProgress,
  Grid
} from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { useMutation, useQuery } from 'react-query';
import { concernService } from '../services/concernService';
import { bookingService } from '../services/bookingService';
import { useAuth } from '../contexts/AuthContext';

const concernTypes = [
  { value: 'booking_issue', label: 'Booking Issue' },
  { value: 'refund_request', label: 'Refund Request' },
  { value: 'train_delay', label: 'Train Delay' },
  { value: 'cancellation', label: 'Cancellation' },
  { value: 'general_inquiry', label: 'General Inquiry' },
  { value: 'complaint', label: 'Complaint' }
];

const priorityLevels = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' }
];

export default function CreateConcern() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [selectedBooking, setSelectedBooking] = useState(null);

  const { control, handleSubmit, formState: { errors }, watch, setValue } = useForm({
    defaultValues: {
      bookingId: '',
      concernType: '',
      priority: 'medium',
      subject: '',
      description: ''
    }
  });

  const watchedBookingId = watch('bookingId');

  // Fetch user's bookings
  const { data: bookingsData } = useQuery(
    'userBookings',
    () => bookingService.getBookings({ limit: 100 }),
    {
      enabled: user?.role === 'passenger'
    }
  );

  const bookings = bookingsData?.bookings || [];

  // Create concern mutation
  const createConcernMutation = useMutation(
    concernService.createConcern,
    {
      onSuccess: (data) => {
        navigate(`/concerns/${data.concern.id}`);
      }
    }
  );

  // Update selected booking when bookingId changes
  useEffect(() => {
    if (watchedBookingId && bookings.length > 0) {
      const booking = bookings.find(b => b.bookingId === watchedBookingId);
      setSelectedBooking(booking);
    } else {
      setSelectedBooking(null);
    }
  }, [watchedBookingId, bookings]);

  const onSubmit = async (data) => {
    try {
      await createConcernMutation.mutateAsync(data);
    } catch (error) {
      // Error is handled by the mutation
    }
  };

  const getBookingDisplayText = (booking) => {
    return `${booking.trainName} (${booking.trainNumber}) - ${booking.from.station} to ${booking.to.station} - ${new Date(booking.journeyDate).toLocaleDateString()}`;
  };

  return (
    <Container maxWidth="md">
      <Box sx={{ mt: 4, mb: 4 }}>
        <Typography variant="h4" gutterBottom>
          Submit a Concern
        </Typography>
        <Typography variant="body1" color="textSecondary" paragraph>
          Please provide details about your concern so we can assist you better.
        </Typography>

        <Paper sx={{ p: 3 }}>
          <form onSubmit={handleSubmit(onSubmit)}>
            <Grid container spacing={3}>
              {/* Booking Selection */}
              <Grid item xs={12}>
                <FormControl fullWidth error={!!errors.bookingId}>
                  <InputLabel>Select Booking *</InputLabel>
                  <Controller
                    name="bookingId"
                    control={control}
                    rules={{ required: 'Please select a booking' }}
                    render={({ field }) => (
                      <Select
                        {...field}
                        label="Select Booking *"
                        disabled={createConcernMutation.isLoading}
                      >
                        {bookings.map((booking) => (
                          <MenuItem key={booking.bookingId} value={booking.bookingId}>
                            {getBookingDisplayText(booking)}
                          </MenuItem>
                        ))}
                      </Select>
                    )}
                  />
                  {errors.bookingId && (
                    <Typography variant="caption" color="error" sx={{ mt: 1 }}>
                      {errors.bookingId.message}
                    </Typography>
                  )}
                </FormControl>
              </Grid>

              {/* Selected Booking Details */}
              {selectedBooking && (
                <Grid item xs={12}>
                  <Paper sx={{ p: 2, bgcolor: 'grey.50' }}>
                    <Typography variant="h6" gutterBottom>
                      Selected Booking Details
                    </Typography>
                    <Grid container spacing={2}>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          Train
                        </Typography>
                        <Typography variant="body1">
                          {selectedBooking.trainName} ({selectedBooking.trainNumber})
                        </Typography>
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          Journey Date
                        </Typography>
                        <Typography variant="body1">
                          {new Date(selectedBooking.journeyDate).toLocaleDateString()}
                        </Typography>
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          From
                        </Typography>
                        <Typography variant="body1">
                          {selectedBooking.from.station} ({selectedBooking.from.code})
                        </Typography>
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          To
                        </Typography>
                        <Typography variant="body1">
                          {selectedBooking.to.station} ({selectedBooking.to.code})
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
                          Total Fare
                        </Typography>
                        <Typography variant="body1">
                          ₹{selectedBooking.fare.totalFare}
                        </Typography>
                      </Grid>
                    </Grid>
                  </Paper>
                </Grid>
              )}

              {/* Concern Type */}
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth error={!!errors.concernType}>
                  <InputLabel>Concern Type *</InputLabel>
                  <Controller
                    name="concernType"
                    control={control}
                    rules={{ required: 'Please select a concern type' }}
                    render={({ field }) => (
                      <Select
                        {...field}
                        label="Concern Type *"
                        disabled={createConcernMutation.isLoading}
                      >
                        {concernTypes.map((type) => (
                          <MenuItem key={type.value} value={type.value}>
                            {type.label}
                          </MenuItem>
                        ))}
                      </Select>
                    )}
                  />
                  {errors.concernType && (
                    <Typography variant="caption" color="error" sx={{ mt: 1 }}>
                      {errors.concernType.message}
                    </Typography>
                  )}
                </FormControl>
              </Grid>

              {/* Priority */}
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth error={!!errors.priority}>
                  <InputLabel>Priority *</InputLabel>
                  <Controller
                    name="priority"
                    control={control}
                    rules={{ required: 'Please select a priority level' }}
                    render={({ field }) => (
                      <Select
                        {...field}
                        label="Priority *"
                        disabled={createConcernMutation.isLoading}
                      >
                        {priorityLevels.map((priority) => (
                          <MenuItem key={priority.value} value={priority.value}>
                            {priority.label}
                          </MenuItem>
                        ))}
                      </Select>
                    )}
                  />
                  {errors.priority && (
                    <Typography variant="caption" color="error" sx={{ mt: 1 }}>
                      {errors.priority.message}
                    </Typography>
                  )}
                </FormControl>
              </Grid>

              {/* Subject */}
              <Grid item xs={12}>
                <Controller
                  name="subject"
                  control={control}
                  rules={{ 
                    required: 'Subject is required',
                    minLength: { value: 5, message: 'Subject must be at least 5 characters' },
                    maxLength: { value: 100, message: 'Subject must not exceed 100 characters' }
                  }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      label="Subject *"
                      error={!!errors.subject}
                      helperText={errors.subject?.message || 'Brief description of your concern'}
                      disabled={createConcernMutation.isLoading}
                    />
                  )}
                />
              </Grid>

              {/* Description */}
              <Grid item xs={12}>
                <Controller
                  name="description"
                  control={control}
                  rules={{ 
                    required: 'Description is required',
                    minLength: { value: 10, message: 'Description must be at least 10 characters' },
                    maxLength: { value: 1000, message: 'Description must not exceed 1000 characters' }
                  }}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      fullWidth
                      multiline
                      rows={6}
                      label="Description *"
                      error={!!errors.description}
                      helperText={errors.description?.message || 'Please provide detailed information about your concern'}
                      disabled={createConcernMutation.isLoading}
                    />
                  )}
                />
              </Grid>

              {/* Error Alert */}
              {createConcernMutation.error && (
                <Grid item xs={12}>
                  <Alert severity="error">
                    {createConcernMutation.error.message || 'Failed to submit concern. Please try again.'}
                  </Alert>
                </Grid>
              )}

              {/* Submit Buttons */}
              <Grid item xs={12}>
                <Box display="flex" gap={2} justifyContent="flex-end">
                  <Button
                    variant="outlined"
                    onClick={() => navigate('/concerns')}
                    disabled={createConcernMutation.isLoading}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="contained"
                    disabled={createConcernMutation.isLoading}
                    startIcon={createConcernMutation.isLoading ? <CircularProgress size={20} /> : null}
                  >
                    {createConcernMutation.isLoading ? 'Submitting...' : 'Submit Concern'}
                  </Button>
                </Box>
              </Grid>
            </Grid>
          </form>
        </Paper>
      </Box>
    </Container>
  );
}