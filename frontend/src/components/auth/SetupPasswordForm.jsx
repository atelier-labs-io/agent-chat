import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Lock, KeyRound } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

import { apiService } from '@/services/api';
import { trackEvent } from '@/utils/analytics';
import { useTheme } from '@/context/ThemeContext';
import LogoLight from '../../assets/brand/logo-light.svg';
import LogoDark from '../../assets/brand/logo-dark.svg';

const setupPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'A palavra-passe deve ter pelo menos 8 caracteres')
      .max(20, 'A palavra-passe deve ter no máximo 20 caracteres'),
    confirmPassword: z.string().min(1, 'Confirme a sua palavra-passe'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'As palavras-passe não coincidem',
    path: ['confirmPassword'],
  });

const SetupPasswordForm = () => {
  const { resolvedTheme } = useTheme();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [status, setStatus] = useState('loading'); // loading | invalid | valid
  const [tokenData, setTokenData] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(setupPasswordSchema),
    defaultValues: {
      password: '',
      confirmPassword: '',
    },
  });

  useEffect(() => {
    if (!token) {
      setStatus('invalid');
      return;
    }

    apiService.auth
      .verifySetupToken(token)
      .then((res) => {
        if (res.data.valid) {
          setTokenData(res.data);
          setStatus('valid');
        } else {
          setStatus('invalid');
        }
      })
      .catch(() => {
        setStatus('invalid');
      });
  }, [token]);

  const onSubmit = async (data) => {
    try {
      await apiService.auth.setupPassword({
        token,
        password: data.password,
      });
      trackEvent('sign_up', { method: 'invite' });
      toast.success('Palavra-passe definida com sucesso!');
      navigate('/login', { replace: true });
    } catch (error) {
      toast.error(error.message || 'Erro ao definir palavra-passe');
    }
  };

  if (status === 'loading') {
    return (
      <Card className="w-full max-w-md shadow-lg login-card-enhanced">
        <CardContent className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-500 border-t-transparent"></div>
        </CardContent>
      </Card>
    );
  }

  if (status === 'invalid') {
    return (
      <Card className="w-full max-w-md shadow-lg login-card-enhanced">
        <div className="flex items-center justify-center">
          <img className="min-w-[190px] max-w-[240px] m-4" src={resolvedTheme === 'dark' ? LogoDark : LogoLight} alt="Abradee" />
        </div>
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-2xl font-bold text-gray-900">Link Inválido</CardTitle>
          <CardDescription className="text-gray-600">
            Este link de ativação é inválido ou já expirou. Por favor, contacte o administrador para
            solicitar um novo link.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-center">
          <Button className="futuristic-button" onClick={() => navigate('/login')}>
            Voltar ao Login
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="w-full">
      <Card className="w-full max-w-md shadow-lg login-card-enhanced">
        <div className="flex items-center justify-center">
          <img className="min-w-[190px] max-w-[240px] m-4" src={resolvedTheme === 'dark' ? LogoDark : LogoLight} alt="Abradee" />
        </div>
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-2xl font-bold text-gray-900">Definir Palavra-Passe</CardTitle>
          <CardDescription className="text-gray-600">
            Olá {tokenData?.first_name}, defina a sua palavra-passe para ativar a conta{' '}
            <strong>{tokenData?.email}</strong>
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit(onSubmit)}>
          <CardContent className="space-y-4">
            {/* Email (read-only) */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Email</Label>
              <Input
                type="email"
                value={tokenData?.email || ''}
                disabled
                className="bg-gray-50 futuristic-input"
              />
            </div>

            {/* Password */}
            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-medium">
                Palavra-Passe
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Mínimo 8 caracteres"
                  className={`pl-10 pr-10 futuristic-input ${errors.password ? 'border-red-500' : ''}`}
                  {...register('password')}
                />
                <button
                  type="button"
                  className="absolute right-3 top-2 h-4 w-4 text-gray-400 hover:text-gray-600"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
              {errors.password && (
                <p className="text-sm text-red-600">{errors.password.message}</p>
              )}
            </div>

            {/* Confirm Password */}
            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-sm font-medium">
                Confirmar Palavra-Passe
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
                <Input
                  id="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  placeholder="Repita a palavra-passe"
                  className={`pl-10 pr-10 futuristic-input ${errors.confirmPassword ? 'border-red-500' : ''}`}
                  {...register('confirmPassword')}
                />
                <button
                  type="button"
                  className="absolute right-3 top-2 h-4 w-4 text-gray-400 hover:text-gray-600"
                  onClick={() => setShowConfirm(!showConfirm)}
                >
                  {showConfirm ? <EyeOff /> : <Eye />}
                </button>
              </div>
              {errors.confirmPassword && (
                <p className="text-sm text-red-600">{errors.confirmPassword.message}</p>
              )}
            </div>
          </CardContent>

          <div className="px-6 pb-6 mt-4">
            <Button type="submit" className="w-full futuristic-button" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
                  A definir...
                </>
              ) : (
                <>
                  <KeyRound className="mr-2 h-4 w-4" />
                  Definir Palavra-Passe
                </>
              )}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default SetupPasswordForm;
