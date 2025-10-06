import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid
} from '@mui/material';
import {
  MoreVert,
  Visibility,
  CheckCircle,
  Cancel,
  Receipt,
  FilterList
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { refundService } from '../services/refundService';
import { useAuth } from '../contexts/AuthContext';

const StatusChip = ({ status }) => {
  const getColor = (status) => {
    switch (status) {
      case 'pending': return 'warning';
      case 'approved': return 'info';
      case 'rejected': return 'error';
      case 'processed': return 'success';
      case 'failed': return 'error';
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

const RefundTypeChip = ({ type }) => {
  const getColor = (type) => {
    switch (type) {
      case 'full': return 'success';
      case 'partial': return 'warning';
      case 'service_charge_only': return 'info';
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

export default function Refunds() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({
    status: '',
    refundType: ''
  });
  const [anchorEl, setAnchorEl] = useState(null);
  const [selectedRefund, setSelectedRefund] = useState(null);
  const [actionDialogOpen, setActionDialogOpen] = useState(false);
  const [actionType, setActionType] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [paymentDetails, setPaymentDetails] = useState({
    transactionId: '',
    bankReference: '',
    notes: ''
  });

  const { data, isLoading, error } = useQuery(
    ['refunds', page, filters],
    () => refundService.getRefunds({
      page,
      limit: 10,
      ...filters
    }),
    {
      keepPreviousData: true
    }
  );

  const approveRefundMutation = useMutation(
    ({ refundId, paymentDetails }) => refundService.approveRefund(refundId, paymentDetails),
    {
      onSuccess: () => {
        queryClient.invalidateQueries('refunds');
        setActionDialogOpen(false);
        setPaymentDetails({ transactionId: '', bankReference: '', notes: '' });
      }
    }
  );

  const rejectRefundMutation = useMutation(
    ({ refundId, rejectionReason }) => refundService.rejectRefund(refundId, rejectionReason),
    {
      onSuccess: () => {
        queryClient.invalidateQueries('refunds');
        setActionDialogOpen(false);
        setRejectionReason('');
      }
    }
  );

  const processRefundMutation = useMutation(
    (refundId) => refundService.processRefund(refundId),
    {
      onSuccess: () => {
        queryClient.invalidateQueries('refunds');
        setActionDialogOpen(false);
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

  const handleMenuOpen = (event, refund) => {
    setAnchorEl(event.currentTarget);
    setSelectedRefund(refund);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedRefund(null);
  };

  const handleView = (refundId) => {
    navigate(`/refunds/${refundId}`);
    handleMenuClose();
  };

  const handleAction = (action) => {
    setActionType(action);
    setActionDialogOpen(true);
    handleMenuClose();
  };

  const handleActionSubmit = () => {
    if (!selectedRefund) return;

    switch (actionType) {
      case 'approve':
        approveRefundMutation.mutate({
          refundId: selectedRefund._id,
          paymentDetails
        });
        break;
      case 'reject':
        rejectRefundMutation.mutate({
          refundId: selectedRefund._id,
          rejectionReason
        });
        break;
      case 'process':
        processRefundMutation.mutate(selectedRefund._id);
        break;
      default:
        break;
    }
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
        Failed to load refunds. Please try again.
      </Alert>
    );
  }

  const refunds = data?.refunds || [];
  const pagination = data?.pagination || {};

  return (
    <Box>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">
          Refund Management
        </Typography>
        <Button
          variant="contained"
          startIcon={<Receipt />}
          onClick={() => navigate('/refunds/create')}
        >
          Process Refund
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
              <MenuItem value="pending">Pending</MenuItem>
              <MenuItem value="approved">Approved</MenuItem>
              <MenuItem value="rejected">Rejected</MenuItem>
              <MenuItem value="processed">Processed</MenuItem>
              <MenuItem value="failed">Failed</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>Refund Type</InputLabel>
            <Select
              value={filters.refundType}
              label="Refund Type"
              onChange={(e) => handleFilterChange('refundType', e.target.value)}
            >
              <MenuItem value="">All</MenuItem>
              <MenuItem value="full">Full Refund</MenuItem>
              <MenuItem value="partial">Partial Refund</MenuItem>
              <MenuItem value="service_charge_only">Service Charge Only</MenuItem>
            </Select>
          </FormControl>
        </Box>
      </Paper>

      {/* Refunds Table */}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Refund ID</TableCell>
              <TableCell>Passenger</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Amount</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Created</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {refunds.map((refund) => (
              <TableRow key={refund._id} hover>
                <TableCell>
                  <Typography variant="body2" fontWeight="medium">
                    {refund._id.slice(-8).toUpperCase()}
                  </Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {refund.passengerId?.firstName} {refund.passengerId?.lastName}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    {refund.passengerId?.email}
                  </Typography>
                </TableCell>
                <TableCell>
                  <RefundTypeChip type={refund.refundType} />
                </TableCell>
                <TableCell>
                  <Typography variant="body2" fontWeight="medium">
                    {formatCurrency(refund.refundAmount)}
                  </Typography>
                  <Typography variant="caption" color="textSecondary">
                    of {formatCurrency(refund.originalAmount)}
                  </Typography>
                </TableCell>
                <TableCell>
                  <StatusChip status={refund.status} />
                </TableCell>
                <TableCell>
                  <Typography variant="body2">
                    {formatDate(refund.createdAt)}
                  </Typography>
                </TableCell>
                <TableCell>
                  <IconButton
                    onClick={(e) => handleMenuOpen(e, refund)}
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
        <MenuItem onClick={() => handleView(selectedRefund?._id)}>
          <Visibility sx={{ mr: 1 }} />
          View Details
        </MenuItem>
        {user?.role === 'customer_service_executive' && selectedRefund?.status === 'pending' && (
          <>
            <MenuItem onClick={() => handleAction('approve')}>
              <CheckCircle sx={{ mr: 1 }} />
              Approve
            </MenuItem>
            <MenuItem onClick={() => handleAction('reject')}>
              <Cancel sx={{ mr: 1 }} />
              Reject
            </MenuItem>
          </>
        )}
        {user?.role === 'customer_service_executive' && selectedRefund?.status === 'approved' && (
          <MenuItem onClick={() => handleAction('process')}>
            <Receipt sx={{ mr: 1 }} />
            Process
          </MenuItem>
        )}
      </Menu>

      {/* Action Dialog */}
      <Dialog open={actionDialogOpen} onClose={() => setActionDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {actionType === 'approve' && 'Approve Refund'}
          {actionType === 'reject' && 'Reject Refund'}
          {actionType === 'process' && 'Process Refund'}
        </DialogTitle>
        <DialogContent>
          {actionType === 'approve' && (
            <Grid container spacing={2} sx={{ mt: 1 }}>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Transaction ID"
                  value={paymentDetails.transactionId}
                  onChange={(e) => setPaymentDetails(prev => ({ ...prev, transactionId: e.target.value }))}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Bank Reference"
                  value={paymentDetails.bankReference}
                  onChange={(e) => setPaymentDetails(prev => ({ ...prev, bankReference: e.target.value }))}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  rows={3}
                  label="Notes"
                  value={paymentDetails.notes}
                  onChange={(e) => setPaymentDetails(prev => ({ ...prev, notes: e.target.value }))}
                />
              </Grid>
            </Grid>
          )}
          {actionType === 'reject' && (
            <TextField
              fullWidth
              multiline
              rows={4}
              label="Rejection Reason"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              sx={{ mt: 1 }}
            />
          )}
          {actionType === 'process' && (
            <Typography>
              Are you sure you want to process this refund? This action cannot be undone.
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setActionDialogOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleActionSubmit}
            variant="contained"
            disabled={
              approveRefundMutation.isLoading ||
              rejectRefundMutation.isLoading ||
              processRefundMutation.isLoading
            }
          >
            {approveRefundMutation.isLoading && 'Approving...'}
            {rejectRefundMutation.isLoading && 'Rejecting...'}
            {processRefundMutation.isLoading && 'Processing...'}
            {!approveRefundMutation.isLoading && !rejectRefundMutation.isLoading && !processRefundMutation.isLoading && 'Confirm'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}