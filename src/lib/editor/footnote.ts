const FOOTNOTE_PATTERN = /\[\*([^\s\]]*)(?:\s+([^\]\n]+?))?\]/g;
const PROTECTED_PATTERN = /(<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>)/gi;

type FootnoteNote = {
  label: string;
  idPart: string;
  content: string;
  referenceIds: string[];
};

function escapeAttribute(value: string) {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function markFootnotes(html: string) {
  return html
    .split(PROTECTED_PATTERN)
    .map((part, index) =>
      index % 2 === 1
        ? part
        : part.replace(FOOTNOTE_PATTERN, (match, name: string, content: string | undefined) => {
            const trimmedContent = content?.trim() ?? '';

            if (!name && !trimmedContent) {
              return match;
            }

            const nameAttribute = name ? ` data-footnote-name="${escapeAttribute(name)}"` : '';
            const ownAttribute = trimmedContent ? ' data-footnote-own="true"' : '';
            const rawAttribute = ` data-footnote-raw="${escapeAttribute(match)}"`;

            return `<sup class="footnote-ref"${nameAttribute}${ownAttribute}${rawAttribute}><a href="#footnotes">*</a><span class="footnote-content">${trimmedContent}</span></sup>`;
          }),
    )
    .join('');
}

export function numberFootnotes(root: ParentNode) {
  const references = Array.from(root.querySelectorAll<HTMLElement>('sup.footnote-ref'));
  const namedContents = new Map<string, string>();

  references.forEach((reference) => {
    const name = reference.dataset.footnoteName;

    if (name && reference.dataset.footnoteOwn === 'true' && !namedContents.has(name)) {
      namedContents.set(name, reference.querySelector('.footnote-content')?.innerHTML ?? '');
    }
  });

  const notes = new Map<string, FootnoteNote>();
  let unnamedCount = 0;

  references.forEach((reference) => {
    const name = reference.dataset.footnoteName;
    const link = reference.querySelector('a');
    const contentElement = reference.querySelector('.footnote-content');

    if (name && !namedContents.has(name)) {
      reference.classList.add('footnote-missing');
      reference.removeAttribute('id');

      if (link) {
        link.textContent = reference.dataset.footnoteRaw ?? `[*${name}]`;
        link.removeAttribute('href');
      }

      return;
    }

    reference.classList.remove('footnote-missing');

    const key = name ? `name:${name}` : `number:${++unnamedCount}`;
    const label = name ?? String(unnamedCount);
    const content = name ? (namedContents.get(name) ?? '') : (contentElement?.innerHTML ?? '');
    const idPart = name ? `name-${name}` : label;
    const note = notes.get(key) ?? { label, idPart, content, referenceIds: [] };
    const referenceId = `footnote-ref-${idPart}-${note.referenceIds.length + 1}`;

    note.referenceIds.push(referenceId);
    notes.set(key, note);

    reference.id = referenceId;

    if (link) {
      link.textContent = `[${label}]`;
      link.setAttribute('href', `#footnote-${idPart}`);
    }

    if (contentElement && reference.dataset.footnoteOwn !== 'true') {
      contentElement.innerHTML = content;
    }
  });

  return Array.from(notes.values());
}

export function createFootnoteList(documentValue: Document, notes: FootnoteNote[]) {
  const section = documentValue.createElement('section');
  const list = documentValue.createElement('ol');

  section.className = 'footnotes';

  notes.forEach((note) => {
    const item = documentValue.createElement('li');
    const content = documentValue.createElement('span');

    item.id = `footnote-${note.idPart}`;

    if (note.referenceIds.length === 1) {
      const backLink = documentValue.createElement('a');

      backLink.setAttribute('href', `#${note.referenceIds[0]}`);
      backLink.textContent = `[${note.label}]`;
      item.append(backLink, ' ');
    } else {
      const label = documentValue.createElement('span');

      label.textContent = `[${note.label}]`;
      item.append(label, ' ');

      note.referenceIds.forEach((referenceId, index) => {
        const backLink = documentValue.createElement('a');
        const marker = documentValue.createElement('sup');

        backLink.setAttribute('href', `#${referenceId}`);
        backLink.textContent = String(index + 1);
        marker.appendChild(backLink);
        item.append(marker, ' ');
      });
    }

    content.innerHTML = note.content;
    item.appendChild(content);
    list.appendChild(item);
  });

  section.appendChild(list);

  return section;
}

export function applyFootnotes(html: string) {
  const documentValue = new DOMParser().parseFromString(markFootnotes(html), 'text/html');
  const notes = numberFootnotes(documentValue.body);

  if (documentValue.body.querySelector('sup.footnote-ref') === null) {
    return html;
  }

  if (notes.length > 0) {
    documentValue.body.appendChild(createFootnoteList(documentValue, notes));
  }

  return documentValue.body.innerHTML;
}
