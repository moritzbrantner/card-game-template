/** Text is always set as text: names and file paths may contain markup. */
export function createElement<TTag extends keyof HTMLElementTagNameMap>(
  tag: TTag,
  options: { className?: string; text?: string } = {},
): HTMLElementTagNameMap[TTag] {
  const element = document.createElement(tag);

  if (options.className) {
    element.className = options.className;
  }

  if (options.text !== undefined) {
    element.textContent = options.text;
  }

  return element;
}

export function createButton(
  text: string,
  className: string,
  onClick: () => void,
) {
  const button = createElement('button', { className, text });
  button.type = 'button';
  button.addEventListener('click', onClick);
  return button;
}

/** A card with a heading and, below it, one paragraph per text. */
export function createCard(title: string, ...paragraphs: string[]) {
  const card = createElement('article', { className: 'overview-card' });
  card.append(
    createElement('h2', { text: title }),
    ...paragraphs.map((text) => createElement('p', { text })),
  );
  return card;
}

export function createChip(
  text: string,
  isActive: boolean,
  onClick: () => void,
) {
  return createButton(
    text,
    isActive ? 'settings-chip is-active' : 'settings-chip',
    onClick,
  );
}

export function createChipGroup(chips: readonly HTMLElement[]) {
  const group = createElement('div', { className: 'settings-toggle-group' });
  group.append(...chips);
  return group;
}

export function createScreenFrame(
  eyebrow: string,
  title: string,
  description: string,
) {
  const screen = createElement('section', { className: 'screen' });
  screen.append(
    createElement('p', { className: 'screen__eyebrow', text: eyebrow }),
    createElement('h1', { className: 'screen__title', text: title }),
    createElement('p', { className: 'screen__description', text: description }),
  );
  return screen;
}
