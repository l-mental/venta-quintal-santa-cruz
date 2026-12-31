import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import EstibadoresApp from './components/estibadores/EstibadoresApp.tsx';
import './index.css';

function RootRouter() {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  if (pathname === '/estibadores' || pathname.startsWith('/estibadores/')) {
    return <EstibadoresApp />;
  }
  return <App />;
}

createRoot(document.getElementById('root')!).render(<RootRouter />);
