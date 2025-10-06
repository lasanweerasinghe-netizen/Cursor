import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Container,
  Paper,
  Typography,
  Box,
  Button,
  Chip,
  Divider,
  TextField,
  Alert,
  CircularProgress,
  Grid,
  Card,
  CardContent,
  List,
  ListItem,
  ListItemText,
  ListItemAvatar,
  Avatar,
  IconButton,
  Menu,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions
} from '@mui/material';
import {
  ArrowBack,
  MoreVert,
  Assignment,
  CheckCircle,
  Cancel,
  Send,
  Person,
  Support
} from '@mui/icons-material';
import { useQuery, useMutation, useQueryClient } from 'react-query';
import { concernService } from '../services/concernService';
import { useAuth } from '../contexts/AuthContext';
import { useSocket } from '../contexts/SocketContext';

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

export default function ConcernDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket, joinConcernRoom, leaveConcernRoom, sendMessage } = useSocket();
  const queryClient = useQueryClient();
  
  const [newMessage, setNewMessage] = useState('');
  const [anchorEl, setAnchorEl] = useState(null);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState('');
  const [resolution, setResolution] = useState('');

  const { data, isLoading, error } = useQuery(
    ['concern', id],
    () => concernService.getConcern(id),
    {
      refetchInterval: 5000, // Refetch every 5 seconds for real-time updates
    }
  );

  const concern = data?.concern;

  // Socket event listeners
  useEffect(() => {
    if (concern && socket) {
      joinConcernRoom(concern._id);

      const handleNewMessage = (data) => {
        if (data.concernId === concern._id) {
          queryClient.invalidateQueries(['concern', id]);
        }
      };

      const handleStatusUpdate = (data) => {
        if (data.concernId === concern._id) {
          queryClient.invalidateQueries(['concern', id]);
        }
      };

      socket.on('new_message', handleNewMessage);
      socket.on('concern_status_update', handleStatusUpdate);

      return () => {
        leaveConcernRoom(concern._id);
        socket.off('new_message', handleNewMessage);
        socket.off('concern_status_update', handleStatusUpdate);
      };
    }
  }, [concern, socket, joinConcernRoom, leaveConcernRoom, queryClient, id]);

  const updateStatusMutation = useMutation(
    ({ status, resolution }) => concernService.updateConcernStatus(id, status, resolution),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['concern', id]);
        setStatusDialogOpen(false);
        setResolution('');
      }
    }
  );

  const addMessageMutation = useMutation(
    ({ message, isInternal }) => concernService.addMessage(id, message, isInternal),
    {
      onSuccess: () => {
        setNewMessage('');
        queryClient.invalidateQueries(['concern', id]);
      }
    }
  );

  const assignConcernMutation = useMutation(
    () => concernService.assignConcern(id, user._id),
    {
      onSuccess: () => {
        queryClient.invalidateQueries(['concern', id]);
        setAnchorEl(null);
      }
    }
  );

  const handleMenuOpen = (event) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleStatusUpdate = (status) => {
    setSelectedStatus(status);
    setStatusDialogOpen(true);
  };

  const handleStatusSubmit = () => {
    updateStatusMutation.mutate({
      status: selectedStatus,
      resolution: selectedStatus === 'resolved' ? resolution : undefined
    });
  };

  const handleSendMessage = () => {
    if (newMessage.trim()) {
      addMessageMutation.mutate({
        message: newMessage.trim(),
        isInternal: user.role === 'customer_service_executive'
      });
    }
  };

  const handleAssignToMe = () => {
    assignConcernMutation.mutate();
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString('en-US', {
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

  if (error || !concern) {
    return (
      <Container>
        <Alert severity="error">
          Failed to load concern details. Please try again.
        </Alert>
      </Container>
    );
  }

  const canManageConcern = user.role === 'customer_service_executive' || 
                          (user.role === 'passenger' && concern.passengerId._id === user.id);

  return (
    <Container maxWidth="lg">
      <Box sx={{ mt: 2, mb: 4 }}>
        {/* Header */}
        <Box display="flex" alignItems="center" justifyContent="space-between" mb={3}>
          <Box display="flex" alignItems="center" gap={2}>
            <IconButton onClick={() => navigate('/concerns')}>
              <ArrowBack />
            </IconButton>
            <Box>
              <Typography variant="h4" gutterBottom>
                {concern.subject}
              </Typography>
              <Box display="flex" gap={1} alignItems="center">
                <StatusChip status={concern.status} />
                <PriorityChip priority={concern.priority} />
                <Chip
                  label={concern.concernType.replace('_', ' ')}
                  size="small"
                  variant="outlined"
                />
              </Box>
            </Box>
          </Box>
          
          {canManageConcern && (
            <IconButton onClick={handleMenuOpen}>
              <MoreVert />
            </IconButton>
          )}
        </Box>

        <Grid container spacing={3}>
          {/* Concern Details */}
          <Grid item xs={12} md={8}>
            <Paper sx={{ p: 3, mb: 3 }}>
              <Typography variant="h6" gutterBottom>
                Concern Details
              </Typography>
              <Typography variant="body1" paragraph>
                {concern.description}
              </Typography>
              
              {concern.resolution && (
                <Box mt={2}>
                  <Typography variant="h6" color="success.main" gutterBottom>
                    Resolution
                  </Typography>
                  <Typography variant="body1">
                    {concern.resolution}
                  </Typography>
                  {concern.resolutionDate && (
                    <Typography variant="caption" color="textSecondary">
                      Resolved on {formatDate(concern.resolutionDate)}
                    </Typography>
                  )}
                </Box>
              )}
            </Paper>

            {/* Messages */}
            <Paper sx={{ p: 3 }}>
              <Typography variant="h6" gutterBottom>
                Messages ({concern.messages?.length || 0})
              </Typography>
              
              {concern.messages && concern.messages.length > 0 ? (
                <List>
                  {concern.messages.map((message, index) => (
                    <ListItem key={index} alignItems="flex-start">
                      <ListItemAvatar>
                        <Avatar>
                          {message.senderId.firstName?.charAt(0)}{message.senderId.lastName?.charAt(0)}
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={
                          <Box display="flex" alignItems="center" gap={1}>
                            <Typography variant="subtitle2">
                              {message.senderId.firstName} {message.senderId.lastName}
                            </Typography>
                            <Chip
                              label={message.senderId.role.replace('_', ' ')}
                              size="small"
                              color="primary"
                              variant="outlined"
                            />
                            {message.isInternal && (
                              <Chip
                                label="Internal"
                                size="small"
                                color="warning"
                                variant="outlined"
                              />
                            )}
                          </Box>
                        }
                        secondary={
                          <Box>
                            <Typography variant="body2" paragraph>
                              {message.message}
                            </Typography>
                            <Typography variant="caption" color="textSecondary">
                              {formatDate(message.timestamp)}
                            </Typography>
                          </Box>
                        }
                      />
                    </ListItem>
                  ))}
                </List>
              ) : (
                <Typography color="textSecondary">
                  No messages yet
                </Typography>
              )}

              {/* New Message Input */}
              {canManageConcern && (
                <Box mt={3}>
                  <Box display="flex" gap={1}>
                    <TextField
                      fullWidth
                      multiline
                      rows={3}
                      placeholder="Type your message..."
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      disabled={addMessageMutation.isLoading}
                    />
                    <Button
                      variant="contained"
                      onClick={handleSendMessage}
                      disabled={!newMessage.trim() || addMessageMutation.isLoading}
                      startIcon={<Send />}
                    >
                      Send
                    </Button>
                  </Box>
                </Box>
              )}
            </Paper>
          </Grid>

          {/* Sidebar */}
          <Grid item xs={12} md={4}>
            {/* Passenger Info */}
            <Card sx={{ mb: 3 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Passenger Information
                </Typography>
                <Box display="flex" alignItems="center" gap={2} mb={2}>
                  <Avatar>
                    {concern.passengerId.firstName?.charAt(0)}{concern.passengerId.lastName?.charAt(0)}
                  </Avatar>
                  <Box>
                    <Typography variant="subtitle1">
                      {concern.passengerId.firstName} {concern.passengerId.lastName}
                    </Typography>
                    <Typography variant="body2" color="textSecondary">
                      {concern.passengerId.email}
                    </Typography>
                  </Box>
                </Box>
                <Typography variant="body2">
                  <strong>Phone:</strong> {concern.passengerId.phone || 'Not provided'}
                </Typography>
              </CardContent>
            </Card>

            {/* Assignment Info */}
            <Card sx={{ mb: 3 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Assignment
                </Typography>
                {concern.assignedTo ? (
                  <Box display="flex" alignItems="center" gap={2}>
                    <Avatar>
                      {concern.assignedTo.firstName?.charAt(0)}{concern.assignedTo.lastName?.charAt(0)}
                    </Avatar>
                    <Box>
                      <Typography variant="subtitle1">
                        {concern.assignedTo.firstName} {concern.assignedTo.lastName}
                      </Typography>
                      <Typography variant="body2" color="textSecondary">
                        Customer Service Executive
                      </Typography>
                    </Box>
                  </Box>
                ) : (
                  <Box>
                    <Typography variant="body2" color="textSecondary" gutterBottom>
                      Not assigned
                    </Typography>
                    {user.role === 'customer_service_executive' && (
                      <Button
                        variant="outlined"
                        size="small"
                        startIcon={<Assignment />}
                        onClick={handleAssignToMe}
                        disabled={assignConcernMutation.isLoading}
                      >
                        Assign to Me
                      </Button>
                    )}
                  </Box>
                )}
              </CardContent>
            </Card>

            {/* Concern Info */}
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Concern Information
                </Typography>
                <Box mb={2}>
                  <Typography variant="body2" color="textSecondary">
                    Created
                  </Typography>
                  <Typography variant="body2">
                    {formatDate(concern.createdAt)}
                  </Typography>
                </Box>
                <Box mb={2}>
                  <Typography variant="body2" color="textSecondary">
                    Last Updated
                  </Typography>
                  <Typography variant="body2">
                    {formatDate(concern.updatedAt)}
                  </Typography>
                </Box>
                <Box mb={2}>
                  <Typography variant="body2" color="textSecondary">
                    Booking ID
                  </Typography>
                  <Typography variant="body2">
                    {concern.bookingId}
                  </Typography>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        </Grid>

        {/* Action Menu */}
        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
        >
          {user.role === 'customer_service_executive' && (
            <>
              {!concern.assignedTo && (
                <MenuItem onClick={handleAssignToMe}>
                  <Assignment sx={{ mr: 1 }} />
                  Assign to Me
                </MenuItem>
              )}
              {concern.status === 'open' && (
                <MenuItem onClick={() => handleStatusUpdate('in_progress')}>
                  <CheckCircle sx={{ mr: 1 }} />
                  Mark In Progress
                </MenuItem>
              )}
              {concern.status === 'in_progress' && (
                <MenuItem onClick={() => handleStatusUpdate('resolved')}>
                  <CheckCircle sx={{ mr: 1 }} />
                  Mark Resolved
                </MenuItem>
              )}
              {concern.status === 'resolved' && (
                <MenuItem onClick={() => handleStatusUpdate('closed')}>
                  <Cancel sx={{ mr: 1 }} />
                  Close Concern
                </MenuItem>
              )}
            </>
          )}
        </Menu>

        {/* Status Update Dialog */}
        <Dialog open={statusDialogOpen} onClose={() => setStatusDialogOpen(false)} maxWidth="sm" fullWidth>
          <DialogTitle>
            Update Status to {selectedStatus.replace('_', ' ').toUpperCase()}
          </DialogTitle>
          <DialogContent>
            {selectedStatus === 'resolved' && (
              <TextField
                fullWidth
                multiline
                rows={4}
                label="Resolution Details"
                value={resolution}
                onChange={(e) => setResolution(e.target.value)}
                placeholder="Please provide details about how the concern was resolved..."
                sx={{ mt: 2 }}
              />
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setStatusDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleStatusSubmit}
              variant="contained"
              disabled={updateStatusMutation.isLoading}
            >
              {updateStatusMutation.isLoading ? 'Updating...' : 'Update Status'}
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </Container>
  );
}