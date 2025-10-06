import api from './api';

export const refundService = {
  createRefund: async (refundData) => {
    const response = await api.post('/refunds', refundData);
    return response.data;
  },

  getRefunds: async (params = {}) => {
    const response = await api.get('/refunds', { params });
    return response.data;
  },

  getRefund: async (id) => {
    const response = await api.get(`/refunds/${id}`);
    return response.data;
  },

  approveRefund: async (id, paymentDetails) => {
    const response = await api.put(`/refunds/${id}/approve`, { paymentDetails });
    return response.data;
  },

  rejectRefund: async (id, rejectionReason) => {
    const response = await api.put(`/refunds/${id}/reject`, { rejectionReason });
    return response.data;
  },

  processRefund: async (id) => {
    const response = await api.put(`/refunds/${id}/process`);
    return response.data;
  },

  getRefundStats: async () => {
    const response = await api.get('/refunds/stats/summary');
    return response.data;
  }
};