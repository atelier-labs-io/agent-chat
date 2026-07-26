import axios from 'axios';

// Configuração base da API

export const API_BASE_URL = import.meta.env.VITE_API_URL || `${window.location.origin}`;

// Criar instância do axios
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Controle para evitar múltiplas tentativas de refresh simultâneas
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Interceptor para adicionar token de autorização
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor para tratar respostas e erros (com refresh automático)
api.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Se recebeu 401 e não é uma retry nem a própria chamada de refresh
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/refresh') &&
      !originalRequest.url?.includes('/auth/login')
    ) {
      const refreshToken = localStorage.getItem('refresh_token');

      // Se não tem refresh token, limpar e deixar o ProtectedRoute lidar
      if (!refreshToken) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('refresh_token');
        return Promise.reject(error);
      }

      // Se já está renovando, enfileirar a request
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        // Chamar endpoint de refresh (sem interceptor para evitar loop)
        const response = await axios.post(`${API_BASE_URL}/auth/refresh`, {
          refresh_token: refreshToken,
        });

        const { access_token, refresh_token: newRefreshToken } = response.data;

        // Salvar novos tokens
        localStorage.setItem('token', access_token);
        localStorage.setItem('refresh_token', newRefreshToken);
        api.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;

        // Processar fila de requests que estavam esperando
        processQueue(null, access_token);

        // Repetir a request original com o novo token
        originalRequest.headers.Authorization = `Bearer ${access_token}`;
        return api(originalRequest);
      } catch (refreshError) {
        // Refresh falhou - limpar tudo
        processQueue(refreshError, null);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('refresh_token');
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    // Tratar outros erros
    const errorMessage = error.response?.data?.detail ||
                        error.response?.data?.message ||
                        error.message ||
                        'Erro desconhecido';

    return Promise.reject({
      ...error,
      message: errorMessage,
      status: error.response?.status,
    });
  }
);

// Funções de API
export const apiService = {
  // Métodos HTTP básicos
  get: (url, config = {}) => api.get(url, config),
  post: (url, data = {}, config = {}) => api.post(url, data, config),
  put: (url, data = {}, config = {}) => api.put(url, data, config),
  delete: (url, config = {}) => api.delete(url, config),
  patch: (url, data = {}, config = {}) => api.patch(url, data, config),

  // Health check
  healthCheck: () => api.get('/health'),

  // Autenticação
  auth: {
    register: (userData) => api.post('/auth/register', userData),
    login: (credentials) => api.post('/auth/login-json', credentials),
    logout: () => api.post('/auth/logout'),
    getProfile: () => api.get('/auth/me'),
    updateProfile: (userData) => api.put('/auth/me', userData),
    changePassword: (passwordData) => api.post('/auth/change-password', passwordData),
    verifyToken: () => api.get('/auth/verify-token'),
    forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
    createAdminSession: () => api.post('/auth/admin-session', {}, { withCredentials: true }),
    verifySetupToken: (token) => api.get(`/auth/verify-setup-token?token=${token}`),
    setupPassword: (data) => api.post('/auth/setup-password', data),
  },

  // Telemetria de feedback em mensagens AI
  feedback: {
    record: (payload) => api.post('/api/message-feedback', payload),
    updateMetadata: (id, metadata) =>
      api.patch(`/api/message-feedback/${id}`, { metadata }),
    listForSession: (sessionId) =>
      api.get('/api/message-feedback', {
        params: { external_session_id: sessionId },
      }),
  },

  // Branding dinâmico (endpoint público)
  branding: {
    get: () => api.get('/api/branding'),
  },

  // Analytics admin
  analytics: {
    dashboard: (params = {}) =>
      api.get('/api/analytics/dashboard', { params }),
    feedbackQueue: (params = {}) =>
      api.get('/api/analytics/feedback-queue', { params }),
  },

  // Utilitários
  setAuthToken: (token) => {
    if (token) {
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      localStorage.setItem('token', token);
    } else {
      delete api.defaults.headers.common['Authorization'];
      localStorage.removeItem('token');
    }
  },

  clearAuth: () => {
    delete api.defaults.headers.common['Authorization'];
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('refresh_token');
  },
};

export default api;
