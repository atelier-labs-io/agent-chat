import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import LoadingSpinner from '@/components/common/LoadingSpinner';

const ProtectedRoute = ({ children, requireAuth = true }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  // Mostrar loading enquanto verifica autenticação
  if (isLoading) {
    return <LoadingSpinner />;
  }

  // Se requer autenticação e usuário não está logado
  if (requireAuth && !isAuthenticated) {
    // Salvar a página que tentou acessar para redirecionar após login
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Se não requer autenticação e usuário está logado (ex: página de login)
  if (!requireAuth && isAuthenticated) {
    // Redirecionar para dashboard se já estiver logado
    return <Navigate to="/chat" replace />;
  }

  // Renderizar o componente filho
  return children;
};

export default ProtectedRoute;