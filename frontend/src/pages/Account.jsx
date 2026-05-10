import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Shield, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

import { useAuth } from '@/context/AuthContext';
import { toast } from 'sonner';

const Account = () => {
  const { user, changePassword } = useAuth();
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const handlePasswordChange = async (e) => {
    e.preventDefault();

    // Validação local das senhas
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error('As senhas não coincidem');
      return;
    }

    if (passwordData.newPassword.length < 6) {
      toast.error('A nova senha deve ter pelo menos 6 caracteres');
      return;
    }

    try {
      const result = await changePassword({
        current_password: passwordData.currentPassword,
        new_password: passwordData.newPassword,
      });

      // Só limpar o formulário se a alteração foi bem-sucedida
      if (result.success) {
        setPasswordData({
          currentPassword: '',
          newPassword: '',
          confirmPassword: '',
        });
      }
      // Se result.success for false, manter os dados no formulário
      // A mensagem de erro já foi exibida pelo AuthContext
      
    } catch (error) {
      // Capturar qualquer erro inesperado
      console.error('Erro inesperado ao alterar senha:', error);
      toast.error('Erro inesperado. Tente novamente.');
    }
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-muted-foreground">Segurança da Conta</h1>
          <p>Gerencie a segurança da sua conta</p>
        </div>
        <Link to="/chat">
          <Button variant="outline" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Voltar ao Chat
          </Button>
        </Link>
      </div>

      {/* Account Security Content */}
      <Card>
        <CardHeader>
          <CardTitle>Segurança da Conta</CardTitle>
          <CardDescription>
            Gerencie a segurança da sua conta
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Informações da conta */}
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Informações da Conta</h4>
            <div className="text-sm text-muted-foreground space-y-1">
              <p>Email: {user?.email}</p>
              <p>Conta criada em: {new Date(user?.created_at).toLocaleDateString('pt-BR')}</p>
              <p>Última atualização: {new Date(user?.updated_at).toLocaleDateString('pt-BR')}</p>
            </div>
          </div>

          <Separator />

          {/* Alterar senha */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium">Alterar Senha</h4>
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="currentPassword">Senha atual</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  value={passwordData.currentPassword}
                  onChange={(e) => setPasswordData(prev => ({
                    ...prev,
                    currentPassword: e.target.value
                  }))}
                  placeholder="Digite sua senha atual"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="newPassword">Nova senha</Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={passwordData.newPassword}
                  onChange={(e) => setPasswordData(prev => ({
                    ...prev,
                    newPassword: e.target.value
                  }))}
                  placeholder="Digite sua nova senha"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">Confirmar nova senha</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  value={passwordData.confirmPassword}
                  onChange={(e) => setPasswordData(prev => ({
                    ...prev,
                    confirmPassword: e.target.value
                  }))}
                  placeholder="Confirme sua nova senha"
                />
              </div>
              <Button type="submit">
                <Shield className="mr-2 h-4 w-4" />
                Alterar Senha
              </Button>
            </form>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Account;