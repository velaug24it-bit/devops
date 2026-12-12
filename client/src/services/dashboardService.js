import api from './api';

const dashboardService = {
  async getStats() {
    const { data } = await api.get('/dashboard/stats');
    return data;
  },

  async getRecentActivities(limit = 10) {
    const { data } = await api.get('/dashboard/recent-activities', { params: { limit } });
    return data;
  },

  async seedDemo() {
    const { data } = await api.post('/dashboard/seed-demo');
    return data;
  },
};

export default dashboardService;
