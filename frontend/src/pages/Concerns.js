import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Button,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  IconButton,
  Menu,
  MenuItem,
  TextField,
  FormControl,
  InputLabel,
  Select,
  Pagination,
  CircularProgress,
  Alert,
  Tooltip
} from '@mui/material';
import {
  Add,
  MoreVert,
  Visibility,
  Edit,
  Assignment,
  FilterList
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { concernService } from '../services/concernService';
import { useAuth } from '../contexts/AuthContext';

const StatusChip = ({ status }) => {
  const getColor = (status) => {
    switch (status) {
      case 'open': return 'error';
      case 'in_progress': return 'warning';
      case 'resolved': return 'success';
      case 'closed': return 'default';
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

const PriorityChip = ({ priority }) => {
  const getColor = (priority) => {
    switch (priority) {
      case 'urgent': return 'error';
      case 'high': return 'warning';
      case 'medium': return 'info';
      case 'low': return 'success';
      default: return 'default';
    }
  };

  return (
    <Chip
      label={priority.toUpperCase()}
      color={getColor(priority)}
      size="small"
      variant="outlined"
    />
  );
};

export default function Concerns() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({
    status: '',
    concernType: '',
    priority: ''
  });
  const [anchorEl, setAnchorEl] = useState(null);
  const [selectedConcern, setSelectedConcern] = useState(null);

  const { data, isLoading, error } = useQuery(
    ['concerns', page, filters],
    () => concernService.getConcerns({
      page,
      limit: 10,
      ...filters
    }),
    {
      keepPreviousData: true
    }
  );

  const assignConcernMutation = useMutation(
    ({ concernId, assignedTo }) => concernService.assignConcern(concernId, assignedTo),
    {
      onSuccess: () => {
        queryClient.invalidateQueries('concerns');
        setAnchorEl(null);
      }
    }
  );

  const updateStatusMutation = useMutation(
    ({ concernId, status, resolution }) => concernService.updateConcernStatus(concernId, status, resolution),
    {
      onSuccess: () => {
        queryClient.invalidateQueries('concerns');
        setAnchorEl(null);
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

  const handleMenuOpen = (event, concern) => {
    setAnchorEl(event.currentTarget);
    setSelectedConcern(concern);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedConcern(null);
  };

  const handleView = (concernId) => {
    navigate(`/concerns/${concernId}`);
    handleMenuClose();
  };

  const handleAssign = () => {
    if (selectedConcern) {
      assignConcernMutation.mutate({
        concernId: selectedConcern._id,
        assignedTo: user._id
      });
    }
  };

  const handleStatusUpdate = (status) => {
    if (selectedConcern) {
      updateStatusMutation.mutate({
        concernId: selectedConcern._id,
        status,
        resolution: status === 'resolved' ? 'Issue resolved successfully' : undefined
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
        Failed to load concerns. Please try again.
      </Alert>
    );
  }

  const concerns = data?.concerns || [];
  const pagination = data?.pagination || {};

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">
          Customer Concerns
        </Typography>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => navigate('/concerns/create')}
        >
          New Concern
        </Button>
      </Box>

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box display="flex" gap={2} alignItems="center" flexWrap="wrap">
          <FilterList color="action" />
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Status</InputLabel>
            <Select
              value={filters.status}
              label="Status"
              onChange={(e) => handleFilterChange('status', e.target.value)}
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="open">Open</MenuItem>
              <MenuItem value="in_progress">In Progress</MenuItem>
              <MenuItem value="resolved">Resolved</MenuItem>
              <MenuItem value="closed">Closed</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>Type</InputLabel>
            <Select
              value={filters.concernType}
              label="Type"
              onChange={(e) => handleFilterChange('concernType', e.target.value)}
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="booking_issue">Booking Issue</MenuItem>
              <MenuItem value="refund_request">Refund Request</MenuItem>
              <MenuItem value="train_delay">Train Delay</MenuItem>
              <MenuItem value="cancellation">Cancellation</MenuItem>
              <MenuItem value="general_inquiry">General Inquiry</MenuItem>
              <MenuItem value="complaint">Complaint</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>Priority</InputLabel>
            <Select
              value={filters.priority}
              label="Priority"
              onChange={(e) => handleFilterChange('priority', e.target.value)}
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="low">Low</MenuItem>
              <MenuItem value="medium">Medium</MenuItem>
              <MenuItem value="high">High</MenuItem>
              <MenuItem value="urgent">Urgent</MenuItem>
            </Select>
          </FormControl>
        </Box>
      </Paper>

      {/* Concerns Table */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Subject</TableCell>
              <TableCell>Passenger</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Priority</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Assigned To</TableCell>
              <TableCell>Created</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {concerns.map((concern) => (
              <TableRow key={concern._id} hover>
                <TableCell>
                  <Typography variant="body2" fontWeight="medium">
                    {concern.subject}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {concern.passengerId?.firstName} {concern.passengerId?.lastName}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {concern.passengerId?.email}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Chip
                    label={concern.concernType.replace('_', ' ')}
                    size="small"
                    variant="outlined"
                  />
                </TableCell>
                <TableCell>
                  <PriorityChip priority={concern.priority} />
                </TableCell>
                <TableCell>
                  <StatusChip status={concern.status} />
                </TableCell>
                <TableCell>
                  {concern.assignedTo ? (
                    <Typography variant="body2">
                      {concern.assignedTo.firstName} {concern.assignedTo.lastName}
                    </Typography>
                  ) : (
                    <Typography variant="body2" color="textSecondary">
                      Unassigned
                    </Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {formatDate(concern.createdAt)}
                  </Typography>
                </TableCell>
                <TableCell>
                  <IconButton
                    onClick={(e) => handleMenuOpen(e, concern)}
                    size="small"
                  >
                    <MoreVert />
                  </IconButton>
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

      {/* Action Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItem onClick={() => handleView(selectedConcern?._id)}>
          <Visibility sx={{ mr: 1 }} />
          View Details
        </MenuItem>
        {user?.role === 'customer_service_executive' && (
          <>
            {!selectedConcern?.assignedTo && (
              <MenuItem onClick={handleAssign}>
                <Assignment sx={{ mr: 1 }} />
                Assign to Me
              </MenuItem>
            )}
            {selectedConcern?.status === 'open' && (
              <MenuItem onClick={() => handleStatusUpdate('in_progress')}>
                <Edit sx={{ mr: 1 }} />
                Mark In Progress
              </MenuItem>
            )}
            {selectedConcern?.status === 'in_progress' && (
              <MenuItem onClick={() => handleStatusUpdate('resolved')}>
                <Edit sx={{ mr: 1 }} />
                Mark Resolved
              </MenuItem>
            )}
          </>
        )}
      </Menu>
    </Box>
  );
}