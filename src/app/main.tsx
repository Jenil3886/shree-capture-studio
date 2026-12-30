import '@fontsource/dm-sans';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/noto-sans-gujarati/gujarati-400.css';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import App from './App';
import { observeBrowserErrors, reportBrowserError } from '../services/http/browserErrors';
import { startAppearance } from './providers/appearance';
import { recoveryReloadKey } from '../services/http/connectionProtocol';
import '../styles/index.css';
import '../styles/workspace.css';
import { startStudioApp, appScope } from './pwa';
try {
  sessionStorage.removeItem(recoveryReloadKey);
} catch {
  // Startup also works when browser storage is unavailable.
}
startAppearance();
startStudioApp();
observeBrowserErrors();
// A data router lets Settings pause links, programmatic navigation and history traversal.
const router = createBrowserRouter([{ path: '*', element: <App /> }], {
  basename: location.pathname.startsWith(appScope) ? appScope : undefined,
});
createRoot(document.getElementById('root')!).render(
  <RouterProvider
    router={router}
    onError={() => reportBrowserError('render')}
  />,
);
