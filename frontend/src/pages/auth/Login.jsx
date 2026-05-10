import React from 'react';
import LoginForm from '@/components/auth/LoginForm';

const Login = () => {
  return (
    <main className="futuristic-background min-h-screen w-full flex items-center justify-center p-4">
      {/* Floating Geometric Elements */}
      <div className="floating-geometric geometric-circle"></div>
      <div className="floating-geometric geometric-triangle"></div>
      <div className="floating-geometric geometric-square"></div>

      {/* Additional decorative elements */}
      <div className="floating-geometric" style={{
        position: 'absolute',
        top: '20%',
        right: '5%',
        width: '60px',
        height: '60px',
        border: '1px solid rgba(251, 146, 60, 0.25)',
        borderRadius: '50%',
        animation: 'geometricFloat 35s linear infinite'
      }}></div>

      <div className="floating-geometric" style={{
        position: 'absolute',
        bottom: '15%',
        left: '8%',
        width: '40px',
        height: '40px',
        background: 'linear-gradient(45deg, rgba(249, 115, 22, 0.15), transparent)',
        transform: 'rotate(45deg)',
        animation: 'geometricFloat 18s linear infinite reverse'
      }}></div>

      <div className="w-full max-w-md relative z-10">
        <LoginForm />
      </div>
    </main>
  );
};

export default Login;
