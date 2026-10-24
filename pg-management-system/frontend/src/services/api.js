import axios from 'axios';
import useAuthStore from '../store/useAuthStore';

let baseURL = import.meta.env.VITE_API_URL || (import.meta.env.MODE === 'production' ? 'https://backend.stayora.va7.dev/api/' : 'http://localhost:8000/api/');
if (!baseURL.endsWith('/api') && !baseURL.endsWith('/api/')) {
  baseURL = baseURL.replace(/\/$/, '') + '/api/';
}
if (!baseURL.endsWith('/')) {
  baseURL += '/';
}

const api = axios.create({
  baseURL,
});

api.interceptors.request.use((config) => {
  // Remove leading slash so it appends to baseURL properly
  if (config.url && config.url.startsWith('/')) {
    config.url = config.url.substring(1);
  }
  
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => Promise.reject(error));

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry && !originalRequest.url.includes('login')) {
      originalRequest._retry = true;
      try {
        const refreshToken = useAuthStore.getState().refreshToken;
        if (!refreshToken) throw new Error("No refresh token");
        
        const res = await axios.post(`${api.defaults.baseURL}/refresh/`, {
          refresh: refreshToken
        });
        
        useAuthStore.getState().setTokens(res.data.access, refreshToken); // Sometimes refresh token is also rotated
        originalRequest.headers.Authorization = `Bearer ${res.data.access}`;
        return api(originalRequest);
      } catch (err) {
        useAuthStore.getState().logout();
        window.location.href = '/login';
        return Promise.reject(err);
      }
    }
    return Promise.reject(error);
  }
);

export default api;
