import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';
import { FirebaseProvider } from './firebase/FirebaseContext';

// Automatically update service worker when new content is available
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <FirebaseProvider>
    <App />
  </FirebaseProvider>
);
