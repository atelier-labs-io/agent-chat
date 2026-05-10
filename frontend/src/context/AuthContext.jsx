import React, { createContext, useContext, useReducer, useEffect } from 'react';
import axios from 'axios';
import { apiService } from '../services/api';
import { toast } from 'sonner';
import { trackEvent } from '@/utils/analytics';

const API_BASE_URL = import.meta.env.VITE_API_URL || `${window.location.origin}`;

// Estados iniciais
const initialState = {
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,
};

// Actions
const AUTH_ACTIONS = {
  LOGIN_START: 'LOGIN_START',
  LOGIN_SUCCESS: 'LOGIN_SUCCESS',
  LOGIN_FAILURE: 'LOGIN_FAILURE',
  LOGOUT: 'LOGOUT',
  REGISTER_START: 'REGISTER_START',
  REGISTER_SUCCESS: 'REGISTER_SUCCESS',
  REGISTER_FAILURE: 'REGISTER_FAILURE',
  UPDATE_PROFILE: 'UPDATE_PROFILE',
  SET_LOADING: 'SET_LOADING',
  CLEAR_ERROR: 'CLEAR_ERROR',
  RESTORE_SESSION: 'RESTORE_SESSION',
};

// Reducer
const authReducer = (state, action) => {
  switch (action.type) {
    case AUTH_ACTIONS.LOGIN_START:
    case AUTH_ACTIONS.REGISTER_START:
      return {
        ...state,
        isLoading: true,
        error: null,
      };

    case AUTH_ACTIONS.LOGIN_SUCCESS:
      return {
        ...state,
        user: action.payload.user,
        token: action.payload.token,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      };

    case AUTH_ACTIONS.REGISTER_SUCCESS:
      return {
        ...state,
        isLoading: false,
        error: null,
      };

    case AUTH_ACTIONS.LOGIN_FAILURE:
    case AUTH_ACTIONS.REGISTER_FAILURE:
      return {
        ...state,
        user: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
        error: action.payload,
      };

    case AUTH_ACTIONS.LOGOUT:
      return {
        ...initialState,
        isLoading: false,
      };

    case AUTH_ACTIONS.UPDATE_PROFILE:
      return {
        ...state,
        user: { ...state.user, ...action.payload },
      };

    case AUTH_ACTIONS.SET_LOADING:
      return {
        ...state,
        isLoading: action.payload,
      };

    case AUTH_ACTIONS.CLEAR_ERROR:
      return {
        ...state,
        error: null,
      };

    case AUTH_ACTIONS.RESTORE_SESSION:
      return {
        ...state,
        user: action.payload.user,
        token: action.payload.token,
        isAuthenticated: true,
        isLoading: false,
      };

    default:
      return state;
  }
};

// Context
const AuthContext = createContext();

// Provider
export const AuthProvider = ({ children }) => {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // Verificar se há sessão salva ao inicializar
  useEffect(() => {
    const restoreSession = async () => {
      try {
        const token = localStorage.getItem('token');
        const userData = localStorage.getItem('user');

        if (token && userData) {
          // Verificar se o token ainda é válido e buscar dados atualizados
          apiService.setAuthToken(token);
          const response = await apiService.auth.getProfile();
          const user = response.data;

          // Atualizar localStorage com dados frescos
          localStorage.setItem('user', JSON.stringify(user));

          dispatch({
            type: AUTH_ACTIONS.RESTORE_SESSION,
            payload: { user, token },
          });
        } else {
          dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false });
        }
      } catch (error) {
        // Access token inválido - tentar renovar via refresh token
        const refreshToken = localStorage.getItem('refresh_token');
        if (refreshToken) {
          try {
            const refreshResponse = await axios.post(`${API_BASE_URL}/auth/refresh`, {
              refresh_token: refreshToken,
            });
            const { access_token, refresh_token: newRefreshToken, user } = refreshResponse.data;

            localStorage.setItem('token', access_token);
            localStorage.setItem('refresh_token', newRefreshToken);
            localStorage.setItem('user', JSON.stringify(user));
            apiService.setAuthToken(access_token);

            dispatch({
              type: AUTH_ACTIONS.RESTORE_SESSION,
              payload: { user, token: access_token },
            });
            return;
          } catch (refreshError) {
            // Refresh também falhou - sessão expirada de vez
          }
        }

        // Limpar tudo
        localStorage.removeItem('token');
        localStorage.removeItem('refresh_token');
        localStorage.removeItem('user');
        apiService.clearAuth();
        dispatch({ type: AUTH_ACTIONS.SET_LOADING, payload: false });
      }
    };

    restoreSession();
  }, []);

  // Função de login
  const login = async (credentials) => {
    try {
      dispatch({ type: AUTH_ACTIONS.LOGIN_START });

      const response = await apiService.auth.login(credentials);
      const { access_token, refresh_token, user } = response.data;

      // Salvar no localStorage
      localStorage.setItem('token', access_token);
      localStorage.setItem('refresh_token', refresh_token);
      localStorage.setItem('user', JSON.stringify(user));

      // Configurar token na API
      apiService.setAuthToken(access_token);

      dispatch({
        type: AUTH_ACTIONS.LOGIN_SUCCESS,
        payload: { user, token: access_token },
      });

      trackEvent('login', { method: 'password' });

      toast.success(`Bem-vindo, ${user.first_name}!`);
      return { success: true };

    } catch (error) {
      const errorMessage = error.message || 'Erro ao fazer login';
      
      dispatch({
        type: AUTH_ACTIONS.LOGIN_FAILURE,
        payload: errorMessage,
      });

      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    }
  };

  // Função de registro
  const register = async (userData) => {
    try {
      dispatch({ type: AUTH_ACTIONS.REGISTER_START });

      await apiService.auth.register(userData);

      dispatch({ type: AUTH_ACTIONS.REGISTER_SUCCESS });

      toast.success('Conta criada com sucesso! Faça login para continuar.');
      return { success: true };

    } catch (error) {
      const errorMessage = error.message || 'Erro ao criar conta';
      
      dispatch({
        type: AUTH_ACTIONS.REGISTER_FAILURE,
        payload: errorMessage,
      });

      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    }
  };

  // Função de logout
  const logout = async () => {
    try {
      // Tentar fazer logout no servidor
      if (state.isAuthenticated) {
        await apiService.auth.logout();
      }
    } catch (error) {
      // Ignorar erros de logout do servidor
      console.warn('Erro ao fazer logout no servidor:', error);
    } finally {
      // Limpar dados locais
      localStorage.removeItem('token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('user');
      apiService.clearAuth();

      dispatch({ type: AUTH_ACTIONS.LOGOUT });
      toast.success('Logout realizado com sucesso');
    }
  };

  // Função para atualizar perfil
  const updateProfile = async (userData) => {
    try {
      const response = await apiService.auth.updateProfile(userData);
      const updatedUser = response.data;

      // Atualizar localStorage
      localStorage.setItem('user', JSON.stringify(updatedUser));

      dispatch({
        type: AUTH_ACTIONS.UPDATE_PROFILE,
        payload: updatedUser,
      });

      toast.success('Perfil atualizado com sucesso');
      return { success: true };

    } catch (error) {
      const errorMessage = error.message || 'Erro ao atualizar perfil';
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    }
  };

  // Função para alterar senha
  const changePassword = async (passwordData) => {
    try {
      await apiService.auth.changePassword(passwordData);

      // Atualizar o usuário para indicar que não precisa mais trocar a senha
      const updatedUser = { ...state.user, must_change_password: false };
      localStorage.setItem('user', JSON.stringify(updatedUser));

      dispatch({
        type: AUTH_ACTIONS.UPDATE_PROFILE,
        payload: { must_change_password: false },
      });

      toast.success('Senha alterada com sucesso');
      return { success: true };

    } catch (error) {
      const errorMessage = error.message || 'Erro ao alterar senha';
      toast.error(errorMessage);
      return { success: false, error: errorMessage };
    }
  };

  // Limpar erro
  const clearError = () => {
    dispatch({ type: AUTH_ACTIONS.CLEAR_ERROR });
  };

  // Valor do contexto
  const value = {
    // Estado
    ...state,
    
    // Ações
    login,
    register,
    logout,
    updateProfile,
    changePassword,
    clearError,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// Hook para usar o contexto
export const useAuth = () => {
  const context = useContext(AuthContext);
  
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  
  return context;
};

export default AuthContext;