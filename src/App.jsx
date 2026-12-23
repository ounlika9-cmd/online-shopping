import React, { useEffect, useState } from 'react';
import { CustomerStore } from './pages/CustomerStore';
import { SellerDashboard } from './pages/SellerDashboard';

function parseRoute() {
  const path = window.location.pathname;
  const search = new URLSearchParams(window.location.search);

  if (path.startsWith('/shop/')) {
    const slug = path.replace(/^\/shop\/?/, '').split('/')[0] || '';
    const inv = search.get('inv') || '';
    return { page: 'shop', slug, inv };
  }

  const mode = search.get('mode') || 'register';
  return { page: 'seller', mode };
}

export function App() {
  const [route, setRoute] = useState(parseRoute);

  useEffect(() => {
    const onPopState = () => setRoute(parseRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateTo = (targetPath) => {
    window.history.pushState({}, '', targetPath);
    setRoute(parseRoute());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (route.page === 'shop') {
    return (
      <CustomerStore
        shopSlug={route.slug}
        invoiceIdParam={route.inv}
        onNavigateHome={() => navigateTo('/')}
      />
    );
  }

  return (
    <SellerDashboard
      initialMode={route.mode}
      onNavigateHome={() => navigateTo('/')}
    />
  );
}

export default App;
