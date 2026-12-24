import './index.css';

import type { DocumentState } from '@moritzbrantner/electron-documents/renderer';

import { createScreenFrame } from './dom';
import { createPokerScreen } from './games/poker-screen';
import { createTcgScreen } from './games/tcg-screen';
import { createUnoScreen } from './games/uno-screen';
import { createNavbar, type AppRoute } from './navbar';
import {
  defaultDesktopPreferences,
  resolveThemePreference,
  type DesktopPreferences,
} from './platform/shared/preferences';
import { createDocumentsScreen } from './screens/documents-screen';
import {
  createCommunicationScreen,
  createHomeScreen,
  createReactHookFormScreen,
  createThreeScreen,
  createUploadScreen,
} from './screens/reference-screens';
import { createSettingsScreen } from './screens/settings-screen';

const systemThemeQuery = window.matchMedia('(prefers-color-scheme: dark)');

const defaultDocumentState: DocumentState = {
  content: '',
  displayName: 'Untitled',
  filePath: null,
  isDirty: false,
  lastSavedAt: null,
  recentDocuments: [],
  statusMessage: 'Ready',
};

const appState = {
  documents: defaultDocumentState,
  preferences: defaultDesktopPreferences,
  ready: false,
};

function applyTheme(preferences: DesktopPreferences) {
  const theme = resolveThemePreference(
    preferences.appearance.theme,
    systemThemeQuery.matches,
  );
  document.documentElement.dataset.theme = theme;
}

function getCurrentRoute(): AppRoute {
  if (window.location.hash === '#/settings') {
    return 'settings';
  }

  if (window.location.hash === '#/uno') {
    return 'uno';
  }

  if (window.location.hash === '#/poker') {
    return 'poker';
  }

  if (window.location.hash === '#/tcg') {
    return 'tcg';
  }

  if (window.location.hash === '#/documents') {
    return 'documents';
  }

  if (window.location.hash === '#/uploads') {
    return 'uploads';
  }

  if (window.location.hash === '#/communication') {
    return 'communication';
  }

  if (window.location.hash === '#/three') {
    return 'three';
  }

  if (window.location.hash === '#/react-hook-form') {
    return 'react-hook-form';
  }

  return 'home';
}

function renderApp() {
  const app = document.getElementById('app');
  if (!app) {
    return;
  }

  const route = getCurrentRoute();
  app.innerHTML = '';
  app.append(createNavbar(route));

  if (!appState.ready) {
    app.append(
      createScreenFrame(
        'Loading',
        'Loading desktop services',
        'Connecting to the preload bridge.',
      ),
    );
    return;
  }

  if (route === 'settings') {
    app.append(createSettingsScreen(appState.preferences));
    return;
  }

  if (route === 'uno') {
    app.append(createUnoScreen(renderApp));
    return;
  }

  if (route === 'poker') {
    app.append(createPokerScreen(renderApp));
    return;
  }

  if (route === 'tcg') {
    app.append(createTcgScreen(renderApp));
    return;
  }

  if (route === 'documents') {
    app.append(createDocumentsScreen(appState.documents));
    return;
  }

  if (route === 'three') {
    app.append(createThreeScreen());
    return;
  }

  if (route === 'react-hook-form') {
    app.append(createReactHookFormScreen());
    return;
  }

  if (route === 'uploads') {
    app.append(createUploadScreen());
    return;
  }

  if (route === 'communication') {
    app.append(createCommunicationScreen());
    return;
  }

  app.append(createHomeScreen());
}

function handleKeyboardShortcuts(event: KeyboardEvent) {
  if (!event.ctrlKey && !event.metaKey) {
    return;
  }

  if (event.altKey) {
    return;
  }

  const key = event.key.toLowerCase();
  let commandId: string | null = null;

  if (key === ',') {
    commandId = 'app.openPreferences';
  } else if (key === 'n' && !event.shiftKey) {
    commandId = 'document.new';
  } else if (key === 'o' && !event.shiftKey) {
    commandId = 'document.open';
  } else if (key === 's' && event.shiftKey) {
    commandId = 'document.saveAs';
  } else if (key === 's') {
    commandId = 'document.save';
  }

  if (!commandId) {
    return;
  }

  event.preventDefault();
  void window.desktop.commands.run(commandId);
}

async function bootstrap() {
  const [preferences, documents] = await Promise.all([
    window.desktop.preferences.getAll(),
    window.desktop.documents.getState(),
  ]);

  appState.preferences = preferences;
  appState.documents = documents;
  appState.ready = true;
  applyTheme(preferences);

  window.desktop.preferences.subscribe((nextPreferences) => {
    appState.preferences = nextPreferences;
    applyTheme(nextPreferences);
    renderApp();
  });

  window.desktop.documents.subscribe((nextDocuments) => {
    appState.documents = nextDocuments;
    renderApp();
  });

  systemThemeQuery.addEventListener('change', () => {
    applyTheme(appState.preferences);
  });

  window.addEventListener('keydown', handleKeyboardShortcuts);
  renderApp();
}

window.addEventListener('hashchange', renderApp);
renderApp();
void bootstrap();
