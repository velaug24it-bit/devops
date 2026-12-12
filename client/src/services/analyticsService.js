import api from './api';

const analyticsService = {
  async getDeploymentAnalytics(days = 30) {
    const { data } = await api.get('/analytics/deployments', { params: { days } });
    return data;
  },

  async getIncidentAnalytics(days = 30) {
    const { data } = await api.get('/analytics/incidents', { params: { days } });
    return data;
  },

  async getEnvironmentAnalytics(days = 30) {
    const { data } = await api.get('/analytics/environments', { params: { days } });
    return data;
  },

  async getActivities(params = {}) {
    const { data } = await api.get('/activities', { params });
    return data;
  },
};

export default analyticsService;
