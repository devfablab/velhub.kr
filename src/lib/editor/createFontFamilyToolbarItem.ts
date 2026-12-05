import type { PluginContext, PluginInfo } from '@toast-ui/editor';

type FontFamilyPayload = {
  fontFamily?: string;
};

type SpanAttrs = {
  htmlAttrs: Record<string, string> | null;
  htmlInline: unknown;
  classNames: string[] | null;
};

type MarkLike = {
  type?: {
    name?: string;
  };
  attrs?: unknown;
};

type NodeLike = {
  marks?: MarkLike[];
};

type FragmentLike = {
  size: number;
  textBetween: (from: number, to: number, separator?: string) => string;
  nodesBetween: (from: number, to: number, callback: (node: NodeLike) => void) => void;
};

type SliceLike = {
  content: FragmentLike;
};

type SelectionLike = {
  from: number;
  to: number;
  empty: boolean;
  content: () => SliceLike;
};

type MappingLike = {
  map: (position: number) => number;
};

type TransactionLike = {
  mapping: MappingLike;
  doc: unknown;
  replaceSelectionWith: (node: unknown) => TransactionLike;
  setSelection: (selection: unknown) => TransactionLike;
  addMark: (from: number, to: number, mark: unknown) => TransactionLike;
};

type TextSelectionLike = {
  create: (doc: unknown, from: number, to: number) => unknown;
};

type SchemaLike = {
  text: (value: string) => unknown;
  marks: {
    span: {
      create: (attrs: { htmlAttrs: Record<string, string> }) => unknown;
    };
  };
};

type CommandContextLike = {
  tr: TransactionLike;
  selection: SelectionLike;
  schema: SchemaLike;
};

type CommandDispatchLike = (tr: TransactionLike) => void;

const FONT_FAMILY_OPTIONS = [
  { value: 'inherit', label: '기본서체' },
  { value: 'var(--nanum-gothic)', label: '나눔고딕' },
  { value: 'var(--nanum-myeongjo)', label: '나눔명조' },
  { value: 'var(--nanum-barun-gothic)', label: '나눔바른고딕' },
  { value: 'var(--nanum-square)', label: '나눔스퀘어' },
  { value: 'var(--nanum-square-round)', label: '나눔스퀘어라운드' },
  { value: 'var(--maru-buri)', label: '마루부리' },
  { value: 'var(--nanum-barunpen)', label: '나눔바른펜' },
  { value: 'var(--nanum-pen)', label: '나눔손글씨 펜' },
  { value: 'var(--nanum-anigo-goding)', label: '고딕 아니고 고딩' },
  { value: 'var(--nanum-dalui-gwedo)', label: '달의궤도' },
  { value: 'var(--nanum-ddobak-ddobak)', label: '또박또박' },
  { value: 'var(--nanum-sea-che)', label: '세아체' },
  { value: 'var(--nanum-yeolahop-banjjak)', label: '열아홉의 반짝임' },
  { value: 'var(--nanum-junghaksaeng)', label: '중학생' },
  { value: 'var(--nanum-himnaeraneun)', label: '힘내라는 말보단' },
];

function isSpanAttrs(value: unknown): value is SpanAttrs {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const target = value as {
    htmlAttrs?: unknown;
    htmlInline?: unknown;
    classNames?: unknown;
  };

  const isValidHtmlAttrs =
    target.htmlAttrs === null || (typeof target.htmlAttrs === 'object' && !Array.isArray(target.htmlAttrs));

  const isValidClassNames =
    target.classNames === undefined ||
    target.classNames === null ||
    (Array.isArray(target.classNames) && target.classNames.every((className) => typeof className === 'string'));

  return isValidHtmlAttrs && isValidClassNames;
}

const CHECK_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 16.17 5.53 12.7a.996.996 0 0 0-1.41 0c-.39.39-.39 1.02 0 1.41l4.18 4.18c.39.39 1.02.39 1.41 0L20.29 7.71c.39-.39.39-1.02 0-1.41a.996.996 0 0 0-1.41 0z"></path></svg>';

const CHEVRON_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M15.88 9.29 12 13.17 8.12 9.29a.996.996 0 0 0-1.41 0c-.39.39-.39 1.02 0 1.41l4.59 4.59c.39.39 1.02.39 1.41 0l4.59-4.59c.39-.39.39-1.02 0-1.41-.39-.38-1.03-.39-1.42 0"></path></svg>';

type FontFamilyOption = (typeof FONT_FAMILY_OPTIONS)[number];

type SelectionStateLike = {
  $from: {
    marks: () => readonly MarkLike[];
  };
};

type EditorViewLike = {
  state: {
    selection: SelectionStateLike;
  };
};

function findFontFamilyOption(value: string): FontFamilyOption {
  return FONT_FAMILY_OPTIONS.find((option) => option.value === value) ?? FONT_FAMILY_OPTIONS[0];
}

function getFontFamilyFromStyle(style: string) {
  const declaration = style
    .split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith('font-family'));

  return declaration ? declaration.slice(declaration.indexOf(':') + 1).trim() : FONT_FAMILY_OPTIONS[0].value;
}

function getSelectionFontFamily(selection: SelectionStateLike) {
  const spanMark = selection.$from
    .marks()
    .find((mark) => mark.type?.name === 'span' && isSpanAttrs(mark.attrs) && mark.attrs.htmlAttrs?.style);

  if (!spanMark || !isSpanAttrs(spanMark.attrs)) {
    return FONT_FAMILY_OPTIONS[0].value;
  }

  return getFontFamilyFromStyle(spanMark.attrs.htmlAttrs?.style ?? '');
}

function createFontFamilyControl(eventEmitter: PluginContext['eventEmitter']) {
  const button = document.createElement('div');

  button.className = 'toastui-editor-font-family-button';
  button.setAttribute('role', 'button');

  const buttonLabel = document.createElement('span');

  buttonLabel.className = 'toastui-editor-font-family-label';
  button.appendChild(buttonLabel);
  button.insertAdjacentHTML('beforeend', CHEVRON_ICON);

  const popupBody = document.createElement('div');

  popupBody.className = 'toastui-editor-popup-body';

  const list = document.createElement('ul');

  list.setAttribute('aria-label', '글꼴');
  list.setAttribute('aria-role', 'menu');

  const items = FONT_FAMILY_OPTIONS.map((option) => {
    const item = document.createElement('li');

    item.setAttribute('aria-role', 'menuitem');
    item.dataset.type = 'fontFamily';

    const label = document.createElement('span');

    label.style.fontFamily = option.value;
    label.textContent = option.label;

    item.appendChild(label);
    item.insertAdjacentHTML('beforeend', CHECK_ICON);

    item.addEventListener('click', () => {
      eventEmitter.emit('command', 'fontFamily', {
        fontFamily: option.value,
      });

      setSelected(option.value);
      eventEmitter.emit('closePopup');
    });

    list.appendChild(item);

    return { item, option };
  });

  popupBody.appendChild(list);

  function setSelected(value: string) {
    const selectedOption = findFontFamilyOption(value);

    buttonLabel.textContent = selectedOption.label;
    buttonLabel.style.fontFamily = selectedOption.value;

    items.forEach(({ item, option }) => {
      const isSelected = option.value === selectedOption.value;

      item.classList.toggle('active', isSelected);
      item.setAttribute('aria-checked', String(isSelected));
    });
  }

  setSelected(FONT_FAMILY_OPTIONS[0].value);

  const popupObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      button.classList.toggle('open', entry.isIntersecting);
    });
  });

  popupObserver.observe(popupBody);

  return {
    setSelected,
    toolbarItem: {
      name: 'fontFamily',
      tooltip: '글꼴',
      el: button,
      popup: {
        className: 'toastui-editor-popup-add-fontFamily',
        body: popupBody,
        style: {
          width: 'auto',
        },
      },
    },
  };
}

function getSpanAttrs(selection: SelectionLike): SpanAttrs {
  const slice = selection.content();

  let attrs: SpanAttrs = {
    htmlAttrs: null,
    htmlInline: null,
    classNames: null,
  };

  slice.content.nodesBetween(0, slice.content.size, (node) => {
    if (!Array.isArray(node.marks) || node.marks.length === 0) {
      return;
    }

    node.marks.forEach((mark) => {
      if (mark.type?.name === 'span' && isSpanAttrs(mark.attrs)) {
        attrs = mark.attrs;
      }
    });
  });

  return attrs;
}

function assignCssValue(previousStyle: string, propertyName: string, propertyValue: string) {
  if (!previousStyle) {
    return `${propertyName}: ${propertyValue};`;
  }

  if (!previousStyle.includes(propertyName)) {
    return `${propertyName}: ${propertyValue}; ${previousStyle}`;
  }

  return previousStyle
    .split(';')
    .map((style) => {
      if (style.includes(propertyName)) {
        return `${propertyName}: ${propertyValue}`;
      }

      return style;
    })
    .filter(Boolean)
    .join(';');
}

function createSelection(
  tr: TransactionLike,
  selection: SelectionLike,
  SelectionClass: TextSelectionLike,
  openTag: string,
  closeTag: string,
) {
  const { mapping, doc } = tr;
  const { from, to, empty } = selection;
  const mappedFrom = mapping.map(from) + openTag.length;
  const mappedTo = mapping.map(to) - closeTag.length;

  return empty ? SelectionClass.create(doc, mappedTo, mappedTo) : SelectionClass.create(doc, mappedFrom, mappedTo);
}

export function fontFamilyPlugin(context: PluginContext): PluginInfo {
  const { eventEmitter, pmState } = context;
  const fontFamilyControl = createFontFamilyControl(eventEmitter);

  return {
    markdownCommands: {
      fontFamily: (
        { fontFamily }: FontFamilyPayload,
        { tr, selection, schema }: CommandContextLike,
        dispatch?: CommandDispatchLike,
      ) => {
        if (!fontFamily) {
          return false;
        }

        const slice = selection.content();
        const textContent = slice.content.textBetween(0, slice.content.size, '\n');
        const openTag = `<span style="font-family: ${fontFamily};">`;
        const closeTag = '</span>';
        const styledText = `${openTag}${textContent}${closeTag}`;

        tr.replaceSelectionWith(schema.text(styledText)).setSelection(
          createSelection(tr, selection, pmState.TextSelection, openTag, closeTag),
        );

        dispatch?.(tr);

        return true;
      },
    },

    wysiwygCommands: {
      fontFamily: (
        { fontFamily }: FontFamilyPayload,
        { tr, selection, schema }: CommandContextLike,
        dispatch?: CommandDispatchLike,
      ) => {
        if (!fontFamily || selection.empty) {
          return false;
        }

        const { from, to } = selection;
        const previousAttrs = getSpanAttrs(selection);
        const previousStyle = previousAttrs.htmlAttrs?.style ?? '';
        const style = assignCssValue(previousStyle, 'font-family', fontFamily);

        const mark = schema.marks.span.create({
          htmlAttrs: {
            ...(previousAttrs.htmlAttrs ?? {}),
            style,
          },
        });

        tr.addMark(from, to, mark);
        dispatch?.(tr);

        return true;
      },
    },

    toolbarItems: [
      {
        groupIndex: 0,
        itemIndex: 0,
        item: fontFamilyControl.toolbarItem,
      },
    ],

    wysiwygPlugins: [
      () =>
        new pmState.Plugin({
          view: () => ({
            update: (view: EditorViewLike) => {
              fontFamilyControl.setSelected(getSelectionFontFamily(view.state.selection));
            },
          }),
        }),
    ],
  };
}
