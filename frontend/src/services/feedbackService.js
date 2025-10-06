import api from './api';

export const feedbackService = {
  submitFeedback: async (feedbackData) => {
    const response = await api.post('/feedback', feedbackData);
    return response.data;
  },

  getFeedback: async (params = {}) => {
    const response = await api.get('/feedback', { params });
    return response.data;
  },

  updateFeedbackStatus: async (id, status, reviewNotes) => {
    const response = await api.put(`/feedback/${id}/status`, { status, reviewNotes });
    return response.data;
  },

  addFeedbackResponse: async (id, message) => {
    const response = await api.post(`/feedback/${id}/response`, { message });
    return response.data;
  },

  getFeedbackStats: async () => {
    const response = await api.get('/feedback/stats/summary');
    return response.data;
  }
};