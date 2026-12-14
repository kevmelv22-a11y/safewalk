import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ConvexReactClient } from 'convex/react';
import { ConvexAuthProvider } from '@convex-dev/auth/react';
import { App } from './App';
import './style.css';

const root = document.getElementById('root')!;
const demo = import.meta.env.DEV && new URLSearchParams(window.location.search).get('demo') === '1';

if (demo) {
  void import('./staff/DemoApp').then(({ DemoApp }) => {
    createRoot(root).render(<StrictMode><DemoApp /></StrictMode>);
  });
} else {
  const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);
  createRoot(root).render(
    <StrictMode><ConvexAuthProvider client={convex}><App /></ConvexAuthProvider></StrictMode>,
  );
}
