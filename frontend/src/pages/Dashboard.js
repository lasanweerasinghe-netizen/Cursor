import React, { useState, useEffect } from 'react';
import {
  Grid,
  Paper,
  Typography,
  Box,
  Card,
  CardContent,
  List,
  ListItem,
  ListItemText,
  Chip,
  CircularProgress,
  Alert
} from '@mui/material';
import {
  Support,
  Receipt,
  Feedback,
  Train,
  TrendingUp,
  TrendingDown
} from '@mui/icons-material';
import { useQuery } from 'react-query';
import { dashboardService } from '../services/dashboardService';
import { useAuth } from '../contexts/AuthContext';

const StatCard = ({ title, value, icon, color = 'primary', trend = null }) => (
  <Card>
    <CardContent>
      <Box display="flex" alignItems="center" justifyContent="space-between">
        <Box>
          <Typography color="textSecondary" gutterBottom variant="h6">
            {title}
          </Typography>
          <Typography variant="h4" component="h2">
            {value}
          </Typography>
          {trend && (
            <Box display="flex" alignItems="center" mt={1}>
              {trend > 0 ? (
                <TrendingUp color="success" fontSize="small" />
              ) : (
                <TrendingDown color="error" fontSize="small" />
              )}
              <Typography variant="body2" color={trend > 0 ? 'success.main' : 'error.main'}>
                {Math.abs(trend)}%
              </Typography>
            </Box>
          )}
        </Box>
        <Box color={`${color}.main`}>
          {icon}
        </Box>
      </Box>
    </CardContent>
  </Card>
);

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

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);

  const { data, isLoading, error } = useQuery(
    'dashboardStats',
    dashboardService.getDashboardStats,
    {
      refetchInterval: 30000, // Refetch every 30 seconds
    }
  );

  useEffect(() => {
    if (data) {
      setStats(data);
    }
  }, [data]);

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
        Failed to load dashboard data. Please try again.
      </Alert>
    );
  }

  const concernStats = stats?.concernStats || [];
  const refundStats = stats?.refundStats || [];
  const feedbackStats = stats?.feedbackStats || [];
  const trainStats = stats?.trainStats || [];
  const recentConcerns = stats?.recentConcerns || [];
  const recentFeedback = stats?.recentFeedback || [];

  // Calculate totals
  const totalConcerns = concernStats.reduce((sum, stat) => sum + stat.count, 0);
  const openConcerns = concernStats.find(stat => stat._id === 'open')?.count || 0;
  const resolvedConcerns = concernStats.find(stat => stat._id === 'resolved')?.count || 0;
  const totalRefunds = refundStats.reduce((sum, stat) => sum + stat.count, 0);
  const totalFeedback = feedbackStats.reduce((sum, stat) => sum + stat.count, 0);
  const delayedTrains = trainStats.find(stat => stat._id === 'delayed')?.count || 0;

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Welcome back, {user?.firstName}!
      </Typography>
      <Typography variant="subtitle1" color="textSecondary" gutterBottom>
        Here's what's happening with your customer service operations.
      </Typography>

      <Grid container spacing={3} sx={{ mt: 2 }}>
        {/* Statistics Cards */}
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Concerns"
            value={totalConcerns}
            icon={<Support sx={{ fontSize: 40 }} />}
            color="primary"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Open Concerns"
            value={openConcerns}
            icon={<Support sx={{ fontSize: 40 }} />}
            color="error"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Resolved Concerns"
            value={resolvedConcerns}
            icon={<Support sx={{ fontSize: 40 }} />}
            color="success"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Total Refunds"
            value={totalRefunds}
            icon={<Receipt sx={{ fontSize: 40 }} />}
            color="secondary"
          />
        </Grid>

        {/* Additional stats for executives */}
        {user?.role !== 'passenger' && (
          <>
            <Grid item xs={12} sm={6} md={3}>
              <StatCard
                title="Total Feedback"
                value={totalFeedback}
                icon={<Feedback sx={{ fontSize: 40 }} />}
                color="info"
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <StatCard
                title="Delayed Trains"
                value={delayedTrains}
                icon={<Train sx={{ fontSize: 40 }} />}
                color="warning"
              />
            </Grid>
          </>
        )}

        {/* Recent Concerns */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Recent Concerns
            </Typography>
            {recentConcerns.length > 0 ? (
              <List>
                {recentConcerns.map((concern) => (
                  <ListItem key={concern._id} divider>
                    <ListItemText
                      primary={concern.subject}
                      secondary={
                        <Box>
                          <Typography variant="body2" color="textSecondary">
                            {concern.passengerId?.firstName} {concern.passengerId?.lastName}
                          </Typography>
                          <Box display="flex" alignItems="center" gap={1} mt={1}>
                            <StatusChip status={concern.status} />
                            <Chip
                              label={concern.concernType.replace('_', ' ')}
                              size="small"
                              variant="outlined"
                            />
                          </Box>
                        </Box>
                      }
                    />
                  </ListItem>
                ))}
              </List>
            ) : (
              <Typography color="textSecondary">
                No recent concerns
              </Typography>
            )}
          </Paper>
        </Grid>

        {/* Recent Feedback */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Recent Feedback
            </Typography>
            {recentFeedback.length > 0 ? (
              <List>
                {recentFeedback.map((feedback) => (
                  <ListItem key={feedback._id} divider>
                    <ListItemText
                      primary={`Rating: ${feedback.rating?.overall}/5`}
                      secondary={
                        <Box>
                          <Typography variant="body2" color="textSecondary">
                            {feedback.passengerId?.firstName} {feedback.passengerId?.lastName}
                          </Typography>
                          <Typography variant="body2" noWrap>
                            {feedback.comments}
                          </Typography>
                        </Box>
                      }
                    />
                  </ListItem>
                ))}
              </List>
            ) : (
              <Typography color="textSecondary">
                No recent feedback
              </Typography>
            )}
          </Paper>
        </Grid>

        {/* Concern Status Breakdown */}
        <Grid item xs={12} md={6}>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              Concern Status Breakdown
            </Typography>
            {concernStats.length > 0 ? (
              <List>
                {concernStats.map((stat) => (
                  <ListItem key={stat._id}>
                    <ListItemText
                      primary={stat._id.replace('_', ' ').toUpperCase()}
                      secondary={`${stat.count} concerns`}
                    />
                    <Box width={100} height={20} bgcolor="grey.200" borderRadius={1}>
                      <Box
                        width={`${(stat.count / totalConcerns) * 100}%`}
                        height="100%"
                        bgcolor="primary.main"
                        borderRadius={1}
                      />
                    </Box>
                  </ListItem>
                ))}
              </List>
            ) : (
              <Typography color="textSecondary">
                No concern data available
              </Typography>
            )}
          </Paper>
        </Grid>

        {/* Refund Status Breakdown */}
        {user?.role !== 'passenger' && (
          <Grid item xs={12} md={6}>
            <Paper sx={{ p: 2 }}>
              <Typography variant="h6" gutterBottom>
                Refund Status Breakdown
              </Typography>
              {refundStats.length > 0 ? (
                <List>
                  {refundStats.map((stat) => (
                    <ListItem key={stat._id}>
                      <ListItemText
                        primary={stat._id.replace('_', ' ').toUpperCase()}
                        secondary={`${stat.count} refunds`}
                      />
                      <Typography variant="body2" color="textSecondary">
                        ₹{stat.totalAmount?.toLocaleString() || 0}
                      </Typography>
                    </ListItem>
                  ))}
                </List>
              ) : (
                <Typography color="textSecondary">
                  No refund data available
                </Typography>
              )}
            </Paper>
          </Grid>
        )}
      </Grid>
    </Box>
  );
}