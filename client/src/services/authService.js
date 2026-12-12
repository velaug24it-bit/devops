import api, { setAccessToken } from './api';

const authService = {
  async register(payload) {
    const { data } = await api.post('/auth/register', payload);
    setAccessToken(data.accessToken);
    return data;
  },

  async login(payload) {
    const { data } = await api.post('/auth/login', payload);
    setAccessToken(data.accessToken);
    return data;
  },

  async refresh() {
    const { data } = await api.post('/auth/refresh');
    setAccessToken(data.accessToken);
    return data;
  },

  async logout() {
    try {
      await api.post('/auth/logout');
    } finally {
      setAccessToken(null);
    }
  },

  async getMe() {
    const { data } = await api.get('/auth/me');
    return data;
  },

  async updateProfile(payload) {
    const { data } = await api.put('/auth/profile', payload);
    return data;
  },

  async changePassword(payload) {
    const { data } = await api.put('/auth/password', payload);
    return data;
  },
};

export default authService;
