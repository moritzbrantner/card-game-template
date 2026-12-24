import {
  createCard,
  createChip,
  createChipGroup,
  createElement,
  createScreenFrame,
} from '../dom';
import type {
  DesktopPreferences,
  ThemePreference,
} from '../platform/shared/preferences';

const themeLabels: Record<ThemePreference, string> = {
  system: 'System theme',
  light: 'Light mode',
  dark: 'Dark mode',
};

function createCheckbox(
  text: string,
  checked: boolean,
  onChange: (checked: boolean) => void,
) {
  const label = createElement('label', { className: 'settings-checkbox' });
  const checkbox = createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = checked;
  checkbox.addEventListener('change', () => onChange(checkbox.checked));
  label.append(checkbox, createElement('span', { text }));
  return label;
}

export function createSettingsScreen(preferences: DesktopPreferences) {
  const screen = createScreenFrame(
    'Application settings',
    'Settings',
    'Preferences are stored in the Electron main process and streamed back into the renderer through the preload bridge.',
  );

  const appearanceCard = createCard('Appearance');
  appearanceCard.append(
    createChipGroup(
      (Object.keys(themeLabels) as ThemePreference[]).map((theme) =>
        createChip(
          themeLabels[theme],
          preferences.appearance.theme === theme,
          () => {
            void window.desktop.preferences.set('appearance', { theme });
          },
        ),
      ),
    ),
  );

  const developerCard = createCard('Developer');
  developerCard.append(
    createCheckbox(
      'Open DevTools automatically on launch',
      preferences.developer.openDevToolsOnLaunch,
      (openDevToolsOnLaunch) => {
        void window.desktop.preferences.set('developer', {
          openDevToolsOnLaunch,
        });
      },
    ),
  );

  const documentsCard = createCard('Documents');
  documentsCard.append(
    createCheckbox(
      'Reopen the last document on launch',
      preferences.documents.reopenLastDocument,
      (reopenLastDocument) => {
        void window.desktop.preferences.set('documents', {
          reopenLastDocument,
        });
      },
    ),
  );

  const grid = createElement('div', { className: 'settings-grid' });
  grid.append(appearanceCard, developerCard, documentsCard);
  screen.append(grid);
  return screen;
}
