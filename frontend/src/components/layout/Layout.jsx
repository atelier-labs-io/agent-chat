import React from 'react';
import Header from './Header';

const Layout = ({ children }) => {
  return (
    <div className="min-h-screen bg-background">
      {/* <Header /> */}
      <main className="">
        {children}
      </main>
    </div>
  );
};

export default Layout;