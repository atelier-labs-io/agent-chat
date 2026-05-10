import React from 'react';
import RememberForm from "@/components/auth/RememberForm"


const Remember = () => {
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
        border: '1px solid rgba(121, 242, 157, 0.2)',
        borderRadius: '50%',
        animation: 'geometricFloat 35s linear infinite'
      }}></div>

      <div className="floating-geometric" style={{
        position: 'absolute',
        bottom: '15%',
        left: '8%',
        width: '40px',
        height: '40px',
        background: 'linear-gradient(45deg, rgba(16, 185, 129, 0.1), transparent)',
        transform: 'rotate(45deg)',
        animation: 'geometricFloat 18s linear infinite reverse'
      }}></div>

      <div className="w-full max-w-md relative z-10">
        <RememberForm />
      </div>
    </main>
  );
};

export default Remember;