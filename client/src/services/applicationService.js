import api from './api';

const applicationService = {
  async getApplications(params = {}) {
    const { data } = await api.get('/applications', { params });
    return data;
  },

  async getApplicationById(id) {
    const { data } = await api.get(`/applications/${id}`);
    return data;
  },

  async createApplication(payload) {
    const { data } = await api.post('/applications', payload);
    return data;
  },

  async updateApplication(id, payload) {
    const { data } = await api.put(`/applications/${id}`, payload);
    return data;
  },

  async deleteApplication(id) {
    const { data } = await api.delete(`/applications/${id}`);
    return data;
  },
};

export default applicationService;
