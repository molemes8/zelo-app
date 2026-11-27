import type { TalkType } from '../../types/database';

export const TALK_TYPE_OPTIONS: {
  value: TalkType;
  label: string;
  badgeClass: string;
}[] = [
  {
    value: 'publico',
    label: 'Público',
    badgeClass: 'bg-primary-container text-on-primary-container',
  },
  {
    value: 'meio_semana',
    label: 'Meio de semana',
    badgeClass: 'bg-secondary-container text-on-secondary-container',
  },
  {
    value: 'parte',
    label: 'Parte',
    badgeClass: 'bg-tertiary-container text-on-tertiary-container',
  },
  {
    value: 'outro',
    label: 'Outro',
    badgeClass: 'bg-surface-container-high text-on-surface-variant',
  },
];

export const QUICK_DURATION_CHIPS = [5, 10, 15, 30] as const;

export function getTalkTypeMeta(type: TalkType) {
  return (
    TALK_TYPE_OPTIONS.find((item) => item.value === type) ??
    TALK_TYPE_OPTIONS[0]
  );
}

const ALLOWED_BLOCK_TAGS = new Set([
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'P',
  'UL',
  'OL',
  'LI',
  'BLOCKQUOTE',
]);

const ALLOWED_INLINE_TAGS = new Set([
  'STRONG',
  'B',
  'EM',
  'I',
  'U',
  'MARK',
  'BR',
]);

const DROP_ENTIRE_TAGS = new Set([
  'STYLE',
  'SCRIPT',
  'XML',
  'HEAD',
  'TITLE',
  'META',
  'LINK',
  'OBJECT',
  'EMBED',
  'IFRAME',
  'NOSCRIPT',
  'SVG',
]);

function normalizeStyleText(el: Element): string {
  return (el.getAttribute('style') ?? '').toLowerCase();
}

function wrapInlineMarks(doc: Document, nodes: Node[], styleText: string): Node[] {
  if (!styleText || nodes.length === 0) return nodes;

  const isBold =
    /font-weight\s*:\s*(bold|bolder|[6-9]00)/.test(styleText) &&
    !/font-weight\s*:\s*(normal|[1-5]00)/.test(styleText);
  const isItalic = /font-style\s*:\s*italic/.test(styleText);
  const isUnderline = /text-decoration[^;]*underline/.test(styleText);
  const isHighlight =
    /mso-highlight\s*:\s*(?!auto|transparent|none|windowtext)/.test(
      styleText,
    ) ||
    /background(?:-color)?\s*:\s*(yellow|#ff|#fe|#fa|#f9|rgb\(\s*25[0-5]\s*,\s*2[2-5]\d)/i.test(
      styleText,
    );

  let current = nodes;

  const wrapWith = (tagName: string) => {
    const wrapper = doc.createElement(tagName);
    for (const n of current) {
      wrapper.appendChild(n);
    }
    current = [wrapper];
  };

  if (isBold) wrapWith('strong');
  if (isItalic) wrapWith('em');
  if (isUnderline) wrapWith('u');
  if (isHighlight) wrapWith('mark');

  return current;
}

function sanitizeDomNode(doc: Document, node: Node): Node[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = (node.textContent ?? '').replace(/\u00a0/g, ' ');
    if (!text) return [];
    return [doc.createTextNode(text)];
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return [];
  }

  const el = node as Element;
  const rawTag = el.tagName.toUpperCase();

  // Remove tags XML/namespace do Microsoft Word (ex: o:p, w:sdt, v:shape)
  if (rawTag.includes(':') || DROP_ENTIRE_TAGS.has(rawTag)) {
    return [];
  }

  const sanitizedChildren: Node[] = [];
  for (const child of Array.from(el.childNodes)) {
    sanitizedChildren.push(...sanitizeDomNode(doc, child));
  }

  if (rawTag === 'BR') {
    return [doc.createElement('br')];
  }

  if (ALLOWED_INLINE_TAGS.has(rawTag)) {
    const targetTag =
      rawTag === 'B'
        ? 'strong'
        : rawTag === 'I'
          ? 'em'
          : rawTag.toLowerCase();
    if (sanitizedChildren.length === 0) return [];
    const out = doc.createElement(targetTag);
    for (const c of sanitizedChildren) {
      out.appendChild(c);
    }
    return [out];
  }

  if (ALLOWED_BLOCK_TAGS.has(rawTag)) {
    let targetTag = rawTag.toLowerCase();
    if (rawTag === 'H1') {
      targetTag = 'h2';
    } else if (rawTag === 'H4' || rawTag === 'H5' || rawTag === 'H6') {
      targetTag = 'h3';
    }

    const out = doc.createElement(targetTag);
    for (const c of sanitizedChildren) {
      out.appendChild(c);
    }

    const textContent = (out.textContent ?? '').trim();
    if (!textContent && targetTag !== 'ul' && targetTag !== 'ol') {
      return [];
    }

    return [out];
  }

  // Span / Font do Word ou Google Docs: preserva apenas formatação semântica limpa
  if (rawTag === 'SPAN' || rawTag === 'FONT') {
    const styleText = normalizeStyleText(el);
    return wrapInlineMarks(doc, sanitizedChildren, styleText);
  }

  // Div / Tr / Td / Section: converte em parágrafo quando contém texto/inline direto
  if (rawTag === 'DIV' || rawTag === 'TD' || rawTag === 'TH') {
    const hasBlockChild = sanitizedChildren.some(
      (n) =>
        n.nodeType === Node.ELEMENT_NODE &&
        ALLOWED_BLOCK_TAGS.has((n as Element).tagName.toUpperCase()),
    );
    if (!hasBlockChild) {
      const p = doc.createElement('p');
      for (const c of sanitizedChildren) {
        p.appendChild(c);
      }
      if ((p.textContent ?? '').trim()) {
        return [p];
      }
      return [];
    }
  }

  // Demais containers (table, tbody, article, a, etc.): desembrulha preservando conteúdo limpo
  return sanitizedChildren;
}

/**
 * Limpa HTML colado do Microsoft Word, Google Docs ou páginas web,
 * removendo atributos inline, classes, tags o:p/xml e preservando apenas
 * estrutura editorial limpa (h2, h3, p, strong, em, u, ul, ol, li, blockquote, mark).
 */
export function cleanPastedWordHtml(rawHtml: string): string {
  if (!rawHtml || typeof DOMParser === 'undefined') {
    return rawHtml;
  }

  // Remove comentários condicionais do Office e blocos XML/style antes do parse
  const preCleaned = rawHtml
    .replace(/<!--\[if[\s\S]*?endif\]-->/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\/?o:p\b[^>]*>/gi, '')
    .replace(/<xml\b[^>]*>[\s\S]*?<\/xml>/gi, '');

  const parser = new DOMParser();
  const parsed = parser.parseFromString(preCleaned, 'text/html');
  const outDoc = document.implementation.createHTMLDocument('');
  const container = outDoc.createElement('div');

  for (const child of Array.from(parsed.body.childNodes)) {
    const cleanedNodes = sanitizeDomNode(outDoc, child);
    for (const node of cleanedNodes) {
      container.appendChild(node);
    }
  }

  return container.innerHTML.trim();
}

/**
 * Sanitiza HTML salvo antes de renderizar no Modo Livro / Tribuna.
 */
export function sanitizeTalkHtmlForReader(rawHtml: string): string {
  if (!rawHtml.trim()) {
    return '';
  }
  return cleanPastedWordHtml(rawHtml);
}

/**
 * Remove tags HTML para pré-visualização ou contagem de palavras.
 */
export function extractPlainText(html: string): string {
  if (!html) return '';
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
