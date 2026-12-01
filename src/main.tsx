import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// Prevent benign ResizeObserver loop notifications from third-party shadow DOM / chart
// components (e.g. MathLive, Plotly) from surfacing as uncaught runtime errors.
if (typeof window !== 'undefined') {
  window.addEventListener(
    'error',
    (event) => {
      const msg = event.message ?? '';
      if (
        msg === 'ResizeObserver loop completed with undelivered notifications.' ||
        msg === 'ResizeObserver loop limit exceeded'
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary scope="app">
    <App />
  </ErrorBoundary>
);
