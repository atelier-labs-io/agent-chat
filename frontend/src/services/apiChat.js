/**
 * API Chat Service
 * Handles communication with chat API using GET requests
 */

import { trackEvent } from '@/utils/analytics';

const API_BASE_URL = import.meta.env.VITE_API_URL || `${window.location.origin}`;


/**
 * Debug logger for API operations
 * @param {string} operation - Operation name
 * @param {any} data - Data to log
 * @param {string} type - Log type (info, error, warn)
 */
const debugLog = (operation, data, type = 'info') => {
  const timestamp = new Date().toISOString();
  const logMessage = `[${timestamp}] API Chat - ${operation}:`;
  
  switch(type) {
    case 'error':
      console.error(logMessage, data);
      break;
    case 'warn':
      console.warn(logMessage, data);
      break;
    default:
      console.log(logMessage, data);
  }
};

/**
 * Build URL with query parameters
 * @param {string} endpoint - API endpoint
 * @param {Object} params - Query parameters
 * @returns {string} Complete URL with parameters
 */
const buildUrl = (endpoint, params = {}) => {
  const url = new URL(`${API_BASE_URL}${endpoint}`);
  
  Object.keys(params).forEach(key => {
    if (params[key] !== null && params[key] !== undefined) {
      url.searchParams.append(key, params[key]);
    }
  });
  
  return url.toString();
};

/**
 * Make GET request with error handling and authentication
 * @param {string} endpoint - API endpoint
 * @param {Object} params - Query parameters
 * @returns {Promise} Response data
 */
const makeGetRequest = async (endpoint, params = {}) => {
  const url = buildUrl(endpoint, params);

  // Get authentication token
  const token = localStorage.getItem('token');
  const headers = {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  debugLog(`Making GET request to ${endpoint}`, {
    url,
    params,
    hasToken: !!token,
    tokenPreview: token ? token.substring(0, 20) + '...' : 'No token'
  });

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers,
    });

    debugLog(`Response status for ${endpoint}`, {
      status: response.status,
      statusText: response.statusText,
      ok: response.ok
    });

    if (!response.ok) {
      const errorText = await response.text();

      // Token expirado - tentar renovar via refresh token
      if (response.status === 401) {
        const refreshToken = localStorage.getItem('refresh_token');

        if (refreshToken) {
          try {
            const refreshResponse = await fetch(`${API_BASE_URL}/auth/refresh`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ refresh_token: refreshToken }),
            });

            if (refreshResponse.ok) {
              const data = await refreshResponse.json();
              localStorage.setItem('token', data.access_token);
              localStorage.setItem('refresh_token', data.refresh_token);

              // Repetir a request original com o novo token
              const retryHeaders = { ...headers, Authorization: `Bearer ${data.access_token}` };
              const retryResponse = await fetch(url, { method: 'GET', headers: retryHeaders });

              if (retryResponse.ok) {
                return await retryResponse.json();
              }
            }
          } catch (refreshError) {
            debugLog('Refresh token failed', refreshError, 'error');
          }
        }

        // Refresh falhou ou não tem refresh token - limpar dados
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('refresh_token');
      }

      throw new Error(`HTTP ${response.status}: ${errorText || response.statusText}`);
    }

    const responseData = await response.json();
    debugLog(`Response data for ${endpoint}`, responseData);
    
    return responseData;
  } catch (error) {
    debugLog(`Error in ${endpoint}`, {
      message: error.message,
      stack: error.stack
    }, 'error');
    throw error;
  }
};

/**
 * API Chat Service Class
 */
class ApiChatService {
  constructor() {
    this.sessionId = null;
    this.isInitialized = false;
    this.agentId = null;
  }

  setAgentId(agent_id) {
    this.agentId = agent_id;
  }

  /**
   * Initialize chat session
   * Calls backend to create new session and gets session ID
   * @returns {Promise<string>} Session ID
   */
  async initializeSession() {
    try {
      debugLog('Initializing session');

      // Create session via GET request - backend will generate session_id
      const response = await makeGetRequest('/api/define-session', {
        agent_id: this.agentId
      });

      if (response && response.session_id) {
        this.sessionId = response.session_id;
        this.isInitialized = true;
        debugLog('Session initialized successfully', {
          sessionId: this.sessionId,
          response
        });

        trackEvent('sessao_iniciada', {
          agent_id: this.agentId ?? null,
        });

        return this.sessionId;
      } else {
        throw new Error('Resposta inválida do servidor - session_id não encontrado');
      }
    } catch (error) {
      this.isInitialized = false;
      debugLog('Failed to initialize session', error, 'error');
      throw new Error(`Falha ao inicializar sessão: ${error.message}`);
    }
  }

  /**
   * Send message to chat API via GET request
   * @param {string} message - Message content
   * @returns {Promise<Object>} API response with message data
   */
  async sendMessage(message) {
    if (!this.sessionId || !this.isInitialized) {
      throw new Error('Sessão não inicializada. Chame initializeSession() primeiro.');
    }

    if (!message || message.trim().length === 0) {
      throw new Error('Mensagem não pode estar vazia.');
    }

    try {
      debugLog('Sending message', {
        sessionId: this.sessionId,
        message: message.trim()
      });

      const response = await makeGetRequest('/api/chat', {
        session_id: this.sessionId,
        query: message.trim(),
        agent_id: this.agentId,
      });

      debugLog('Message sent successfully', response);

      trackEvent('mensagem_enviada', {
        agent_id: this.agentId ?? null,
        session_id: this.sessionId ?? null,
        message_length: message.trim().length,
      });

      return response;
    } catch (error) {
      debugLog('Failed to send message', error, 'error');
      trackEvent('erro_chat', {
        agent_id: this.agentId ?? null,
        session_id: this.sessionId ?? null,
        error_code: error?.message ?? 'unknown',
      });
      throw new Error(`Falha ao enviar mensagem: ${error.message}`);
    }
  }

  /**
   * Get current session information
   * @returns {Object} Session information
   */
  getSessionInfo() {
    return {
      sessionId: this.sessionId,
      isInitialized: this.isInitialized,
      hasValidSession: !!(this.sessionId && this.isInitialized)
    };
  }

  /**
   * Reset session (clears current session and reinitializes)
   * @returns {Promise<string>} New session ID
   */
  async resetSession() {
    debugLog('Resetting session', { oldSessionId: this.sessionId });

    this.sessionId = null;
    this.isInitialized = false;

    return await this.initializeSession();
  }

  /**
   * Check if session is valid and ready
   * @returns {boolean} Session validity status
   */
  isSessionValid() {
    return !!(this.sessionId && this.isInitialized);
  }

  /**
   * Get session status for UI display
   * @returns {Object} Status information for UI
   */
  getSessionStatus() {
    return {
      connected: this.isSessionValid(),
      sessionId: this.sessionId,
      shortSessionId: this.sessionId ? this.sessionId.substring(0, 8) : '',
      statusText: this.isSessionValid() ? 'Conectado' : 'Desconectado'
    };
  }

  /**
   * List user sessions
   * @returns {Promise<Array>} Array of user sessions
   */
  async listSessions() {
    try {
      debugLog('Listing sessions');

      const response = await makeGetRequest('/api/list-sessions', {
        agent_id: this.agentId
      });

      debugLog('Sessions retrieved successfully', response);
      return response.sessions || [];

    } catch (error) {
      debugLog('Failed to list sessions', error, 'error');
      throw new Error(`Falha ao listar sessões: ${error.message}`);
    }
  }

  /**
   * Get session events (chat history)
   * @param {string} sessionId - Session ID to get events from
   * @returns {Promise<Object>} Session events with filtered chat messages
   */
  async getSessionEvents(sessionId) {
    if (!sessionId) {
      throw new Error('Session ID é obrigatório');
    }

    try {
      debugLog('Getting session events', { sessionId });

      const response = await makeGetRequest('/api/session-events', {
        session_id: sessionId,
        agent_id: this.agentId
      });

      debugLog('Session events retrieved successfully', {
        sessionId,
        totalMessages: response.chat_messages,
        totalEvents: response.total_events
      });

      return response;

    } catch (error) {
      debugLog('Failed to get session events', error, 'error');
      throw new Error(`Falha ao buscar eventos da sessão: ${error.message}`);
    }
  }
}

// Export singleton instance
export const apiChatService = new ApiChatService();

// Export utilities and constants
export { ApiChatService, debugLog };

// Export API configuration for external use
export const API_CONFIG = {
  BASE_URL: API_BASE_URL,
  ENDPOINTS: {
    DEFINE_SESSION: '/api/define-session',
    CHAT: '/api/chat',
    LIST_SESSIONS: '/api/list-sessions'
  },
  REQUEST_METHOD: 'GET'
};