import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from './components/Common';
import './index.css';
import { APP_CONFIG } from './lib/constants';
import { Root } from './Root';

// Optional personal styles in src/locals.css, which is git-ignored. See the README.
import.meta.glob('./locals.css', { eager: true });

document.title = `${APP_CONFIG.APP_NAME} - ${APP_CONFIG.AUTHOR_NAME}`;

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <ErrorBoundary>
            <Root />
        </ErrorBoundary>
    </StrictMode>,
);
