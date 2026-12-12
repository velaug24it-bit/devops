import api from './api';

const incidentService = {
  async getIncidents(params = {}) {
    const { data } = await api.get('/incidents', { params });
    return data;
  },

  async getIncidentById(id) {
    const { data } = await api.get(`/incidents/${id}`);
    return data;
  },

  async createIncident(payload) {
    const { data } = await api.post('/incidents', payload);
    return data;
  },

  async updateIncident(id, payload) {
    const { data } = await api.put(`/incidents/${id}`, payload);
    return data;
  },

  async updateIncidentStatus(id, payload) {
    const { data } = await api.patch(`/incidents/${id}/status`, payload);
    return data;
  },
};

export default incidentService;
