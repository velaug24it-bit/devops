import api from './api';

const deploymentService = {
  async getDeployments(params = {}) {
    const { data } = await api.get('/deployments', { params });
    return data;
  },

  async getDeploymentById(id) {
    const { data } = await api.get(`/deployments/${id}`);
    return data;
  },

  async createDeployment(payload) {
    const { data } = await api.post('/deployments', payload);
    return data;
  },

  async updateDeploymentStatus(id, payload) {
    const { data } = await api.patch(`/deployments/${id}/status`, payload);
    return data;
  },

  async deleteDeployment(id) {
    const { data } = await api.delete(`/deployments/${id}`);
    return data;
  },
};

export default deploymentService;
