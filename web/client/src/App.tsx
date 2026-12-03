import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { ToastProvider } from './components/Toast';
import { AccessoriesPage } from './pages/AccessoriesPage';
import { AllSetsPage } from './pages/AllSetsPage';
import { ExportsPage } from './pages/ExportsPage';
import { MyCollectionPage } from './pages/MyCollectionPage';
import { OverviewPage } from './pages/OverviewPage';
import { SalesPage } from './pages/SalesPage';

function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, refetchOnWindowFocus: true, retry: 3 },
    },
  });
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<OverviewPage />} />
        <Route path="sets" element={<AllSetsPage />} />
        <Route path="collection" element={<MyCollectionPage />} />
        <Route path="accessories" element={<AccessoriesPage />} />
        <Route path="sales" element={<SalesPage />} />
        <Route path="exports" element={<ExportsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}
