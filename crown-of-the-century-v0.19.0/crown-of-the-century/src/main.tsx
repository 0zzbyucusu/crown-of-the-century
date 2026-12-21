import '@fontsource/old-standard-tt/latin-400.css';
import '@fontsource/old-standard-tt/latin-ext-400.css';
import '@fontsource/old-standard-tt/latin-700.css';
import '@fontsource/old-standard-tt/latin-ext-700.css';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
