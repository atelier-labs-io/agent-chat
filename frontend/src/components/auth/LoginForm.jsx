import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, LogIn } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';

import { useAuth } from '@/context/AuthContext';
import { useShiftEnter } from '@/hooks/useShiftEnter';
import { useTheme } from '@/context/ThemeContext';

import LogoLight from "../../assets/brand/logo-light.svg";
import LogoDark from "../../assets/brand/logo-dark.svg";

// Schema de validação
const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'O email é obrigatório')
    .email('Introduza um email válido'),
  password: z
    .string()
    .min(1, 'A palavra-passe é obrigatória')
    .min(6, 'A palavra-passe deve ter pelo menos 6 caracteres'),
});

const LoginForm = () => {
  const [showPassword, setShowPassword] = useState(false);
  const { login, isLoading, error } = useAuth();
  const { resolvedTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();

  // Pegar URL de redirecionamento
  const from = location.state?.from?.pathname || '/chat';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data) => {
    try {
      const result = await login(data);
      
      if (result.success) {
        navigate(from, { replace: true });
      } else {
        // Definir erro específico no campo se necessário
        if (result.error.includes('email')) {
          setError('email', { message: result.error });
        } else if (result.error.includes('senha')) {
          setError('password', { message: result.error });
        }
      }
    } catch (error) {
      console.error('Erro no login:', error);
    }
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  // Hook para Shift+Enter no formulário de login
  const { shiftEnterProps } = useShiftEnter(() => {
    handleSubmit(onSubmit)();
  }, { enabled: !isSubmitting && !isLoading });

  return (
    <div className="w-full">
      <Card className="w-full max-w-md shadow-lg login-card-enhanced">
        <div className="flex items-center justify-center">
            <img
              className="min-w-[280px] max-w-[360px] mx-4 -my-6"
              src={resolvedTheme === 'dark' ? LogoDark : LogoLight}
              alt="Abradee"
            />
          </div>
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-2xl font-bold text-foreground">
            Bem-vindo
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            Introduza as suas credenciais para aceder ao Abradee
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <CardContent className="space-y-4">
            {/* Campo Email */}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">
                Email
              </Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-foreground-subtle" />
                <Input
                  id="email"
                  type="email"
                  placeholder="email@exemplo.com"
                  className={`pl-10 futuristic-input ${errors.email ? 'border-red-500' : ''}`}
                  {...register('email')}
                />
              </div>
              {errors.email && (
                <p className="text-sm text-red-600">{errors.email.message}</p>
              )}
            </div>

            {/* Campo Senha */}
            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-medium">
                Palavra-Passe
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-foreground-subtle" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Digite a sua palavra-passe"
                  className={`pl-10 pr-10 futuristic-input ${errors.password ? 'border-red-500' : ''}`}
                  {...register('password')}
                  {...shiftEnterProps}
                />
                <button
                  type="button"
                  className="absolute right-3 top-2 h-4 w-4 text-foreground-subtle hover:text-muted-foreground"
                  onClick={togglePasswordVisibility}
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
              {errors.password && (
                <p className="text-sm text-red-600">{errors.password.message}</p>
              )}
            </div>

            {/* Erro geral */}
            {error && (
              <div className="p-3 text-sm text-red-600 bg-red-50 border border-red-200 rounded-md">
                {error}
              </div>
            )}

            {/* Link para esqueci a senha */}
            <div className="text-right mb-4">
              <Link
                to="/forgot-password"
                className="text-sm text-primary hover:text-primary-hover hover:underline"
              >
                Esqueceu-se da sua palavra-passe?
              </Link>
            </div>
          </CardContent>

          <CardFooter className="flex flex-col space-y-4">
            {/* Botão de Login */}
            <Button
              type="submit"
              className="w-full futuristic-button"
              disabled={isSubmitting || isLoading}
            >
              {isSubmitting || isLoading ? (
                <>
                  <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                  Entrando...
                </>
              ) : (
                <>
                  <LogIn className="mr-2 h-4 w-4" />
                  Entrar
                </>
              )}
            </Button>

            {/* Link para registro */}
            <div className="text-center text-sm text-muted-foreground">
              Abradee © {new Date().getFullYear()}. Todos os direitos reservados.<br />
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
};

export default LoginForm;