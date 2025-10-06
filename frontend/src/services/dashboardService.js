import api from './api';

export const dashboardService = {
  getDashboardStats: async () => {
    const response = await api.get('/dashboard/stats');
    return response.data;
  },

  getPriorityConcerns: async () => {
    const response = await api.get('/dashboard/concerns/priority');
    return response.data;
  },

  getPerformanceMetrics: async () => {
    const response = await api.get('/dashboard/performance');
    return response.data;
  },

  getTrendsData: async () => {
    const response = await api.get('/dashboard/trends');
    return response.data;
  }
};