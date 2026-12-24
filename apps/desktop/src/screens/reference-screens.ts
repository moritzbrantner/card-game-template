import { createSharedButtonLabel } from '@repo/ui';

import { createCard, createElement, createScreenFrame } from '../dom';

function createCardGrid(cards: readonly HTMLElement[]) {
  const grid = createElement('div', { className: 'overview-grid' });
  grid.append(...cards);
  return grid;
}

export function createHomeScreen() {
  const screen = createScreenFrame(
    'Desktop foundation',
    'Hello Electron!',
    'This template now wires reusable platform packages for preferences, commands, document save/load, and window state while keeping app-specific UI at the root.',
  );

  const sharedPackageCard = createCard(
    'Shared platform package',
    'The renderer consumes the same final package names you can publish later under the @moritzbrantner scope.',
  );
  sharedPackageCard.append(
    createElement('code', {
      className: 'shared-package-label',
      text: createSharedButtonLabel({ label: 'desktop-launch' }),
    }),
  );

  const featuresList = createElement('ul', { className: 'overview-list' });
  featuresList.append(
    ...[
      'Preferences now persist through a typed preload-safe store.',
      'Documents support save, save as, reopen recent, and dirty state.',
      'CmdOrCtrl+, / N / O / S hotkeys run through a reusable command registry.',
    ].map((text) => createElement('li', { text })),
  );
  const featuresCard = createCard('Foundation features');
  featuresCard.append(featuresList);

  screen.append(createCardGrid([sharedPackageCard, featuresCard]));
  return screen;
}

export function createThreeScreen() {
  const screen = createScreenFrame(
    'Three dimensional',
    'Three.js',
    'A dedicated route for 3D demos, experiments, and future scene work in the desktop app.',
  );

  const cube = createElement('div', { className: 'three-cube' });
  cube.append(
    ...['front', 'back', 'right', 'left', 'top', 'bottom'].map((side) =>
      createElement('span', { className: `three-face three-face--${side}` }),
    ),
  );

  const showcase = createElement('div', { className: 'three-showcase' });
  showcase.append(createElement('div', { className: 'three-orbit' }), cube);
  screen.append(showcase);
  return screen;
}

export function createReactHookFormScreen() {
  const screen = createScreenFrame(
    'Form state overview',
    'React Hook Form',
    'A reference page for the core React Hook Form pieces and how they affect required, dirty, validity, and reset.',
  );

  screen.append(
    createCardGrid([
      createCard(
        'useForm',
        'Creates the form API, default values, and formState for the rest of the tree.',
      ),
      createCard(
        'register',
        'Connects uncontrolled inputs and attaches validation rules at the field edge.',
      ),
      createCard(
        'Controller',
        'Bridges controlled components into the same dirty and validity model.',
      ),
      createCard(
        'reset',
        'Restores defaults, clears errors, and can establish a new clean baseline.',
      ),
    ]),
  );
  return screen;
}

export function createUploadScreen() {
  const screen = createScreenFrame(
    'Cross-app upload reference',
    'Uploads',
    'Uploads stay app-specific here, while the reusable platform layer handles preferences, commands, persistence, and documents.',
  );

  screen.append(
    createCard(
      'Renderer picker',
      'This route remains a placeholder for future drag-and-drop and file intake work.',
      'Current upload items and queue normalization can now be layered on top of the new package-backed foundation.',
    ),
  );
  return screen;
}

export function createCommunicationScreen() {
  const screen = createScreenFrame(
    'Communication category',
    'Realtime communication',
    'A reference page for the main building blocks behind low-latency collaboration and shared-state syncing.',
  );

  screen.append(
    createCardGrid([
      createCard(
        'Websockets',
        'Websockets keep a persistent connection open so the app can exchange low-latency events.',
      ),
      createCard(
        'CRDTs',
        'CRDTs allow multiple replicas to edit the same document concurrently and still converge.',
      ),
    ]),
  );
  return screen;
}
