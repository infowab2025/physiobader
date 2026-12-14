import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import axios from 'axios';

const configuredApiUrl = import.meta.env.VITE_API_URL?.trim() || '/api';
axios.defaults.baseURL = /^https?:\/\//i.test(configuredApiUrl)
  ? configuredApiUrl
  : `${window.location.origin}${configuredApiUrl.startsWith('/') ? configuredApiUrl : `/${configuredApiUrl}`}`;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
