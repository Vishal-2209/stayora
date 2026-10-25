import axios from 'axios';
import useAuthStore from '../store/useAuthStore';
import usePlanGateStore from '../store/usePlanGateStore';

// The API origin is configuration, not code: it comes from VITE_API_URL
// (set in .env.production for builds, .env for local dev — see DEPLOY.md).
// Vite inlines VITE_* at build time, so a missing value means the build was
// made without it: say so loudly instead of silently guessing a host.
const envBase = import.meta.env.VITE_API_URL;
if (!envBase) {
  console.error('[api] VITE_API_URL is not set — add it to .env.production before building (see DEPLOY.md).');
}
let baseURL = envBase || 'http://localhost:8000/api/';
if (!baseURL.endsWith('/api') && !baseURL.endsWith('/api/')) {
  baseURL = baseURL.replace(/\/$/, '') + '/api/';
}
if (!baseURL.endsWith('/')) {
  baseURL += '/';
}

const api = axios.create({
  baseURL,
});

// Shared slot for the in-flight token refresh (see the 401 branch below).
let refreshPromise = null;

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

    // 402 is the backend's plan gate (see core/exceptions.py). This is the
    // deepest of the three places a tier can bite: the page is already on
    // screen and one of its queries came back refused. Rather than let each
    // page invent its own message, the shared dialog explains it and the page
    // keeps whatever state it already had.
    if (error.response?.status === 402) {
      const url = originalRequest?.url ?? '';
      // The backend does not say which tier it wanted, but every paid module
      // maps cleanly here: analytics and its reports are Premium, the rest
      // (inventory, menus) are Standard.
      const minPlan = /analytics/i.test(url) && !/summary/i.test(url) ? 'PREMIUM' : 'STANDARD';
      // Grouped by the page on screen so a screen whose three queries all
      // come back refused asks once rather than once each.
      usePlanGateStore.getState().open({ minPlan, scope: window.location.pathname });
    }
    if (error.response?.status === 401 && !originalRequest._retry && !originalRequest.url.includes('login')) {
      originalRequest._retry = true;
      // One refresh at a time. The backend rotates on every use
      // (SIMPLE_JWT.ROTATE_REFRESH_TOKENS) and blacklists the old token, so
      // a page whose four queries all come back 401 used to fire four
      // refreshes: the first won and rotated, the other three presented the
      // now-dead token and logged the user out mid-session. All concurrent
      // 401s now await the same promise, and the rotated refresh token from
      // the response is persisted — keeping the old one guaranteed the NEXT
      // refresh would fail too.
      if (!refreshPromise) {
        refreshPromise = (async () => {
          try {
            const refreshToken = useAuthStore.getState().refreshToken;
            if (!refreshToken) throw new Error('No refresh token');

            // baseURL already ends with '/', so appending '/refresh/' blindly
            // produced '/api//refresh/': a 404 that logged every user out the
            // moment their access token expired.
            const refreshURL = `${api.defaults.baseURL.replace(/\/+$/, '')}/refresh/`;
            const res = await axios.post(refreshURL, {
              refresh: refreshToken,
            });
            const nextRefresh = res.data.refresh || refreshToken;
            useAuthStore.getState().setTokens(res.data.access, nextRefresh);
            return res.data.access;
          } catch (err) {
            useAuthStore.getState().logout();
            window.location.href = '/login';
            throw err;
          } finally {
            // Cleared either way: success so the next expiry starts fresh,
            // failure so a later attempt is not chained to a dead promise.
            refreshPromise = null;
          }
        })();
      }
      try {
        const access = await refreshPromise;
        originalRequest.headers.Authorization = `Bearer ${access}`;
        return api(originalRequest);
      } catch (err) {
        return Promise.reject(err);
      }
    }
    return Promise.reject(error);
  }
);

// Errors logged to the console keep their axios `config` — which carries the
// Authorization header (and, on a refresh failure, the refresh token). Browser
// consoles are readable by anyone at the machine and by anything that can
// read a page's logs, so log the useful, secret-free parts only.
export const logApiError = (label, err) => {
  const status = err?.response?.status;
  const url = err?.config?.url;
  if (status) {
    console.error(`[${label}] HTTP ${status}`, url ?? '');
  } else {
    console.error(`[${label}]`, err?.message ?? 'request failed');
  }
};

export default api;
