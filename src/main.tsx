import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {recoverFromChunkError} from './utils/chunkRecovery';

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  void recoverFromChunkError(false);
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
