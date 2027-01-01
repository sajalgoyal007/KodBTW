import React from 'react';
import ReactDOM from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { applyInitialTheme, ThemeProvider } from './context/ThemeContext';
import App from './App';
import './styles/index.css';

applyInitialTheme();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider><App /></ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
    {import.meta.env.PROD && !['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname) && (
      <Analytics />
    )}
  </React.StrictMode>
);
