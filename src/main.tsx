import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Toaster } from './components/Toaster.tsx';
import { useSessionStore } from './store';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary onReset={() => useSessionStore.getState().clearSession()}>
      <App />
      <Toaster />
    </ErrorBoundary>
  </StrictMode>,
);
