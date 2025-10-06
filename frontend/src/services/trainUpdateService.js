import api from './api';

export const trainUpdateService = {
  getTrainUpdates: async (params = {}) => {
    const response = await api.get('/train-updates', { params });
    return response.data;
  },

  getTrainUpdate: async (trainNumber) => {
    const response = await api.get(`/train-updates/${trainNumber}`);
    return response.data;
  },

  createTrainUpdate: async (trainData) => {
    const response = await api.post('/train-updates', trainData);
    return response.data;
  },

  updateTrainStatus: async (trainNumber, statusData) => {
    const response = await api.put(`/train-updates/${trainNumber}/status`, statusData);
    return response.data;
  },

  addAnnouncement: async (trainNumber, announcement) => {
    const response = await api.post(`/train-updates/${trainNumber}/announcements`, announcement);
    return response.data;
  },

  searchTrainsByRoute: async (from, to, date) => {
    const response = await api.get('/train-updates/search/route', {
      params: { from, to, date }
    });
    return response.data;
  },

  getDelayStats: async () => {
    const response = await api.get('/train-updates/stats/delays');
    return response.data;
  }
};