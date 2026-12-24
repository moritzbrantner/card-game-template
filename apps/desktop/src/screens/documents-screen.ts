import type { DocumentState } from '@moritzbrantner/electron-documents/renderer';

import {
  createButton,
  createCard,
  createElement,
  createScreenFrame,
} from '../dom';

const documentCommands = [
  { commandId: 'document.new', label: 'New' },
  { commandId: 'document.open', label: 'Open' },
  { commandId: 'document.save', label: 'Save' },
  { commandId: 'document.saveAs', label: 'Save As' },
];

function createSummary(state: DocumentState) {
  const meta = createElement('div', { className: 'document-meta' });
  meta.append(
    createElement('strong', { text: state.displayName }),
    createElement('span', { text: state.filePath ?? 'No file path yet' }),
    createElement('span', { text: state.statusMessage }),
  );

  const summary = createElement('div', { className: 'document-summary' });
  summary.append(
    state.isDirty
      ? createElement('span', {
          className: 'status-badge status-badge--warn',
          text: 'Unsaved changes',
        })
      : createElement('span', { className: 'status-badge', text: 'Saved' }),
    meta,
  );
  return summary;
}

function createEditorCard(state: DocumentState) {
  const editor = createElement('textarea', { className: 'document-editor' });
  editor.value = state.content;
  editor.placeholder = 'Write something, then save it to a .desktop.json file.';
  editor.addEventListener('input', () => {
    void window.desktop.documents.updateDraft(editor.value);
  });

  const card = createElement('article', { className: 'overview-card' });
  card.append(
    createElement('label', {
      className: 'document-editor-label',
      text: 'Current document',
    }),
    editor,
  );
  return card;
}

function createRecentCard(state: DocumentState) {
  const list = createElement('div', { className: 'recent-list' });

  if (state.recentDocuments.length === 0) {
    list.append(createElement('p', { text: 'No recent documents yet.' }));
  }

  for (const recent of state.recentDocuments) {
    const button = createButton('', 'recent-item', () => {
      void window.desktop.documents.openRecent(recent.filePath);
    });
    button.append(
      createElement('strong', { text: recent.name }),
      createElement('span', { text: recent.filePath }),
      createElement('span', {
        text: new Date(recent.lastOpenedAt).toLocaleString(),
      }),
    );
    list.append(button);
  }

  const card = createCard('Recent files');
  card.append(list);
  return card;
}

export function createDocumentsScreen(state: DocumentState) {
  const screen = createScreenFrame(
    'Save and load',
    'Documents',
    'This route is backed by reusable document workflow packages and the application command registry.',
  );

  const toolbar = createElement('div', { className: 'document-toolbar' });
  toolbar.append(
    ...documentCommands.map(({ commandId, label }) =>
      createButton(label, 'upload-button', () => {
        void window.desktop.commands.run(commandId);
      }),
    ),
  );

  const layout = createElement('div', { className: 'document-layout' });
  layout.append(createEditorCard(state), createRecentCard(state));
  screen.append(toolbar, createSummary(state), layout);
  return screen;
}
