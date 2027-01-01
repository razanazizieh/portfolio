import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/inter-tight';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/amiri/arabic-400.css';
import 'lenis/dist/lenis.css';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && !(window as Window & { __devGreetingShown?: boolean }).__devGreetingShown) {
  (window as Window & { __devGreetingShown?: boolean }).__devGreetingShown = true;
  console.log(
    '%c developer %c  Curiosity looks good on you. No console errors were harmed in the making of this site.\n%c  → razan_az@outlook.com',
    'background:#111111;color:#F5F4F0;padding:4px 8px;font-family:monospace;font-size:12px;letter-spacing:0.08em;',
    'color:#111111;font-family:sans-serif;font-size:12px;',
    'color:#666666;font-family:monospace;font-size:11px;'
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
