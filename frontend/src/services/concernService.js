import api from './api';

export const concernService = {
  createConcern: async (concernData) => {
    const response = await api.post('/concerns', concernData);
    return response.data;
  },

  getConcerns: async (params = {}) => {
    const response = await api.get('/concerns', { params });
    return response.data;
  },

  getConcern: async (id) => {
    const response = await api.get(`/concerns/${id}`);
    return response.data;
  },

  assignConcern: async (id, assignedTo) => {
    const response = await api.put(`/concerns/${id}/assign`, { assignedTo });
    return response.data;
  },

  updateConcernStatus: async (id, status, resolution) => {
    const response = await api.put(`/concerns/${id}/status`, { status, resolution });
    return response.data;
  },

  addMessage: async (id, message, isInternal = false) => {
    const response = await api.post(`/concerns/${id}/messages`, { message, isInternal });
    return response.data;
  }
};