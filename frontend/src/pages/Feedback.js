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
  Rating,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from '@mui/material';
import {
  Feedback as FeedbackIcon,
  Star,
  FilterList,
  Visibility,
  Reply
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { feedbackService } from '../services/feedbackService';
import { useAuth } from '../contexts/AuthContext';

const StatusChip = ({ status }) => {
  const getColor = (status) => {
    switch (status) {
      case 'submitted': return 'info';
      case 'under_review': return 'warning';
      case 'acknowledged': return 'primary';
      case 'resolved': return 'success';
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

const FeedbackTypeChip = ({ type }) => {
  const getColor = (type) => {
    switch (type) {
      case 'service_rating': return 'success';
      case 'concern_resolution': return 'info';
      case 'general_feedback': return 'primary';
      case 'complaint': return 'error';
      default: return 'default';
    }
  };

  return (
    <Chip
      label={type.replace('_', ' ').toUpperCase()}
      color={getColor(type)}
      size="small"
      variant="outlined"
    />
  );
};

export default function Feedback() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({
    feedbackType: '',
    status: ''
  });
  const [selectedFeedback, setSelectedFeedback] = useState(null);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);
  const [responseDialogOpen, setResponseDialogOpen] = useState(false);
  const [responseMessage, setResponseMessage] = useState('');

  const { data, isLoading, error } = useQuery(
    ['feedback', page, filters],
    () => feedbackService.getFeedback({
      page,
      limit: 10,
      ...filters
    }),
    {
      keepPreviousData: true
    }
  );

  const updateStatusMutation = useMutation(
    ({ feedbackId, status, reviewNotes }) => feedbackService.updateFeedbackStatus(feedbackId, status, reviewNotes),
    {
      onSuccess: () => {
        queryClient.invalidateQueries('feedback');
      }
    }
  );

  const addResponseMutation = useMutation(
    ({ feedbackId, message }) => feedbackService.addFeedbackResponse(feedbackId, message),
    {
      onSuccess: () => {
        queryClient.invalidateQueries('feedback');
        setResponseDialogOpen(false);
        setResponseMessage('');
      }
    }
  );

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({
      ...prev,
      [field]: value
    }));
    setPage(1);
  };

  const handleViewDetails = (feedback) => {
    setSelectedFeedback(feedback);
    setDetailsDialogOpen(true);
  };

  const handleAddResponse = (feedback) => {
    setSelectedFeedback(feedback);
    setResponseDialogOpen(true);
  };

  const handleResponseSubmit = () => {
    if (selectedFeedback && responseMessage.trim()) {
      addResponseMutation.mutate({
        feedbackId: selectedFeedback._id,
        message: responseMessage.trim()
      });
    }
  };

  const handleStatusUpdate = (status) => {
    if (selectedFeedback) {
      updateStatusMutation.mutate({
        feedbackId: selectedFeedback._id,
        status,
        reviewNotes: `Status updated to ${status}`
      });
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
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
        Failed to load feedback. Please try again.
      </Alert>
    );
  }

  const feedback = data?.feedback || [];
  const pagination = data?.pagination || {};

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">
          Customer Feedback
        </Typography>
        <Button
          variant="contained"
          startIcon={<FeedbackIcon />}
          onClick={() => {/* Navigate to feedback form */}}
        >
          Submit Feedback
        </Button>
      </Box>

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box display="flex" gap={2} alignItems="center" flexWrap="wrap">
          <FilterList color="action" />
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>Feedback Type</InputLabel>
            <Select
              value={filters.feedbackType}
              label="Feedback Type"
              onChange={(e) => handleFilterChange('feedbackType', e.target.value)}
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="service_rating">Service Rating</MenuItem>
              <MenuItem value="concern_resolution">Concern Resolution</MenuItem>
              <MenuItem value="general_feedback">General Feedback</MenuItem>
              <MenuItem value="complaint">Complaint</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Status</InputLabel>
            <Select
              value={filters.status}
              label="Status"
              onChange={(e) => handleFilterChange('status', e.target.value)}
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="submitted">Submitted</MenuItem>
              <MenuItem value="under_review">Under Review</MenuItem>
              <MenuItem value="acknowledged">Acknowledged</MenuItem>
              <MenuItem value="resolved">Resolved</MenuItem>
            </Select>
          </FormControl>
        </Box>
      </Paper>

      {/* Feedback Table */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Feedback</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Rating</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Submitted By</TableCell>
              <TableCell>Date</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {feedback.map((item) => (
              <TableRow key={item._id} hover>
                <TableCell>
                  <Typography variant="body2" fontWeight="medium" noWrap sx={{ maxWidth: 200 }}>
                    {item.comments || 'No comments'}
                  </Typography>
                  {item.suggestions && (
                    <Typography variant="caption" color="textSecondary" noWrap sx={{ maxWidth: 200 }}>
                      Suggestions: {item.suggestions}
                    </Typography>
                  )}
                </TableCell>
                <TableCell>
                  <FeedbackTypeChip type={item.feedbackType} />
                </TableCell>
                <TableCell>
                  <Box display="flex" alignItems="center" gap={1}>
                    <Rating
                      value={item.rating?.overall || 0}
                      readOnly
                      size="small"
                    />
                    <Typography variant="body2">
                      {item.rating?.overall || 0}/5
                    </Typography>
                  </Box>
                </TableCell>
                <TableCell>
                  <StatusChip status={item.status} />
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {item.passengerId?.firstName} {item.passengerId?.lastName}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {item.passengerId?.email}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {formatDate(item.createdAt)}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => handleViewDetails(item)}
                    startIcon={<Visibility />}
                  >
                    View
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

      {/* Feedback Details Dialog */}
      <Dialog open={detailsDialogOpen} onClose={() => setDetailsDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          Feedback Details
        </DialogTitle>
        <DialogContent>
          {selectedFeedback && (
            <Grid container spacing={3}>
              {/* Basic Information */}
              <Grid item xs={12}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Feedback Information
                    </Typography>
                    <Grid container spacing={2}>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          Type
                        </Typography>
                        <FeedbackTypeChip type={selectedFeedback.feedbackType} />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          Status
                        </Typography>
                        <StatusChip status={selectedFeedback.status} />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          Overall Rating
                        </Typography>
                        <Box display="flex" alignItems="center" gap={1}>
                          <Rating
                            value={selectedFeedback.rating?.overall || 0}
                            readOnly
                          />
                          <Typography variant="body1">
                            {selectedFeedback.rating?.overall || 0}/5
                          </Typography>
                        </Box>
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <Typography variant="body2" color="textSecondary">
                          Submitted Date
                        </Typography>
                        <Typography variant="body1">
                          {formatDate(selectedFeedback.createdAt)}
                        </Typography>
                      </Grid>
                    </Grid>
                  </CardContent>
                </Card>
              </Grid>

              {/* Detailed Ratings */}
              <Grid item xs={12}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Detailed Ratings
                    </Typography>
                    <Grid container spacing={2}>
                      {selectedFeedback.rating?.responseTime && (
                        <Grid item xs={12} sm={6}>
                          <Typography variant="body2" color="textSecondary">
                            Response Time
                          </Typography>
                          <Box display="flex" alignItems="center" gap={1}>
                            <Rating
                              value={selectedFeedback.rating.responseTime}
                              readOnly
                              size="small"
                            />
                            <Typography variant="body2">
                              {selectedFeedback.rating.responseTime}/5
                            </Typography>
                          </Box>
                        </Grid>
                      )}
                      {selectedFeedback.rating?.resolutionQuality && (
                        <Grid item xs={12} sm={6}>
                          <Typography variant="body2" color="textSecondary">
                            Resolution Quality
                          </Typography>
                          <Box display="flex" alignItems="center" gap={1}>
                            <Rating
                              value={selectedFeedback.rating.resolutionQuality}
                              readOnly
                              size="small"
                            />
                            <Typography variant="body2">
                              {selectedFeedback.rating.resolutionQuality}/5
                            </Typography>
                          </Box>
                        </Grid>
                      )}
                      {selectedFeedback.rating?.staffCourtesy && (
                        <Grid item xs={12} sm={6}>
                          <Typography variant="body2" color="textSecondary">
                            Staff Courtesy
                          </Typography>
                          <Box display="flex" alignItems="center" gap={1}>
                            <Rating
                              value={selectedFeedback.rating.staffCourtesy}
                              readOnly
                              size="small"
                            />
                            <Typography variant="body2">
                              {selectedFeedback.rating.staffCourtesy}/5
                            </Typography>
                          </Box>
                        </Grid>
                      )}
                      {selectedFeedback.rating?.communication && (
                        <Grid item xs={12} sm={6}>
                          <Typography variant="body2" color="textSecondary">
                            Communication
                          </Typography>
                          <Box display="flex" alignItems="center" gap={1}>
                            <Rating
                              value={selectedFeedback.rating.communication}
                              readOnly
                              size="small"
                            />
                            <Typography variant="body2">
                              {selectedFeedback.rating.communication}/5
                            </Typography>
                          </Box>
                        </Grid>
                      )}
                    </Grid>
                  </CardContent>
                </Card>
              </Grid>

              {/* Comments and Suggestions */}
              <Grid item xs={12}>
                <Card>
                  <CardContent>
                    <Typography variant="h6" gutterBottom>
                      Comments & Suggestions
                    </Typography>
                    {selectedFeedback.comments && (
                      <Box mb={2}>
                        <Typography variant="body2" color="textSecondary">
                          Comments
                        </Typography>
                        <Typography variant="body1">
                          {selectedFeedback.comments}
                        </Typography>
                      </Box>
                    )}
                    {selectedFeedback.suggestions && (
                      <Box>
                        <Typography variant="body2" color="textSecondary">
                          Suggestions
                        </Typography>
                        <Typography variant="body1">
                          {selectedFeedback.suggestions}
                        </Typography>
                      </Box>
                    )}
                  </CardContent>
                </Card>
              </Grid>

              {/* Response */}
              {selectedFeedback.response && (
                <Grid item xs={12}>
                  <Card>
                    <CardContent>
                      <Typography variant="h6" gutterBottom>
                        Response
                      </Typography>
                      <Typography variant="body1" paragraph>
                        {selectedFeedback.response.message}
                      </Typography>
                      <Typography variant="caption" color="textSecondary">
                        Responded by {selectedFeedback.response.respondedBy?.firstName} {selectedFeedback.response.respondedBy?.lastName} on {formatDate(selectedFeedback.response.respondedAt)}
                      </Typography>
                    </CardContent>
                  </Card>
                </Grid>
              )}
            </Grid>
          )}
        </DialogContent>
        <DialogActions>
          {user?.role === 'customer_service_executive' && (
            <>
              <Button
                onClick={() => handleAddResponse(selectedFeedback)}
                startIcon={<Reply />}
              >
                Add Response
              </Button>
              <Button
                onClick={() => handleStatusUpdate('acknowledged')}
                variant="outlined"
              >
                Acknowledge
              </Button>
            </>
          )}
          <Button onClick={() => setDetailsDialogOpen(false)}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Response Dialog */}
      <Dialog open={responseDialogOpen} onClose={() => setResponseDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          Add Response
        </DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            multiline
            rows={4}
            label="Response Message"
            value={responseMessage}
            onChange={(e) => setResponseMessage(e.target.value)}
            placeholder="Type your response here..."
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setResponseDialogOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleResponseSubmit}
            variant="contained"
            disabled={!responseMessage.trim() || addResponseMutation.isLoading}
          >
            {addResponseMutation.isLoading ? 'Sending...' : 'Send Response'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* No data message */}
      {feedback.length === 0 && (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <FeedbackIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
          <Typography variant="h6" color="textSecondary">
            No feedback found
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Customer feedback will appear here
          </Typography>
        </Paper>
      )}
    </Box>
  );
}