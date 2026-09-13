import React from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, Clock } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

const ChangePasswordDialog = ({ open, onClose }) => {
  const navigate = useNavigate();

  const handleChangePassword = () => {
    onClose();
    navigate('/account');
  };

  const handleLater = () => {
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent showCloseButton={false} className="sm:max-w-md">
        <DialogHeader className="text-center sm:text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-r from-primary to-primary-hover">
            <KeyRound className="h-8 w-8 text-white" />
          </div>
          <DialogTitle className="text-xl font-bold text-center">
            Alteração de Senha Necessária
          </DialogTitle>
          <DialogDescription className="text-center pt-2 text-base">
            Por motivos de segurança, é necessário que você altere sua senha.
            Recomendamos que faça esta alteração o mais breve possível para
            garantir a segurança da sua conta.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="flex flex-col gap-2 sm:flex-col pt-4">
          <Button
            onClick={handleChangePassword}
            className="w-full bg-primary hover:bg-primary-dark text-white"
          >
            <KeyRound className="h-4 w-4 mr-2" />
            Alterar Senha Agora
          </Button>
          <Button
            variant="outline"
            onClick={handleLater}
            className="w-full"
          >
            <Clock className="h-4 w-4 mr-2" />
            Fazer Isso Mais Tarde
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ChangePasswordDialog;
