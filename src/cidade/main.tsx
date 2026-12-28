import { createRoot } from 'react-dom/client';
import { avisarCelular } from '../celular';
import '../estilo.css';
import '../regiao/estilo.css';
import './estilo.css';

await avisarCelular();
const { App } = await import('./App');
createRoot(document.getElementById('raiz')!).render(<App />);
