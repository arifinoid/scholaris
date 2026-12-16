import { useEffect } from 'react';
import { Platform } from 'react-native';

/** Per-page document metadata applied to the web `document`. */
export interface DocumentMetaOptions {
  title: string;
  description?: string;
  /** Open Graph object type. Defaults to `website`. */
  type?: string;
}

type MetaAttribute = 'name' | 'property';

interface MetaTagSpec {
  attribute: MetaAttribute;
  key: string;
}

/**
 * The tags managed by `useDocumentMeta`. `description` and the title-related
 * tags are filled from the hook input; `og:type` and `twitter:card` are static.
 */
const META_TAGS: readonly MetaTagSpec[] = [
  { attribute: 'name', key: 'description' },
  { attribute: 'property', key: 'og:title' },
  { attribute: 'property', key: 'og:description' },
  { attribute: 'property', key: 'og:type' },
  { attribute: 'name', key: 'twitter:card' },
  { attribute: 'name', key: 'twitter:title' },
  { attribute: 'name', key: 'twitter:description' },
];

type AppliedMeta = {
  element: HTMLMetaElement;
  created: boolean;
  previousContent: string | null;
};

function applyMetaTag(doc: Document, spec: MetaTagSpec, content: string): AppliedMeta {
  const selector = `meta[${spec.attribute}="${spec.key}"]`;
  const existing = doc.head.querySelector<HTMLMetaElement>(selector);

  if (existing) {
    const previousContent = existing.getAttribute('content');
    existing.setAttribute('content', content);
    return { element: existing, created: false, previousContent };
  }

  const element = doc.createElement('meta');
  element.setAttribute(spec.attribute, spec.key);
  element.setAttribute('content', content);
  doc.head.appendChild(element);
  return { element, created: true, previousContent: null };
}

/**
 * Sets `document.title` and the description/Open Graph/Twitter meta tags for
 * the current screen on web. Restores the previous title and tag contents on
 * unmount, and is a no-op on native platforms.
 *
 * The effect re-runs when the inputs change (e.g. the scholarship loads or the
 * locale switches), so the metadata always matches the rendered screen.
 */
export function useDocumentMeta({
  title,
  description,
  type = 'website',
}: DocumentMetaOptions): void {
  useEffect(() => {
    if (Platform.OS !== 'web') return;

    const doc = document;
    if (!doc?.head) return;

    const previousTitle = doc.title;
    doc.title = title;

    const descriptionContent = description ?? '';
    const applied: AppliedMeta[] = [
      applyMetaTag(doc, META_TAGS[0], descriptionContent),
      applyMetaTag(doc, META_TAGS[1], title),
      applyMetaTag(doc, META_TAGS[2], descriptionContent),
      applyMetaTag(doc, META_TAGS[3], type),
      applyMetaTag(doc, META_TAGS[4], 'summary'),
      applyMetaTag(doc, META_TAGS[5], title),
      applyMetaTag(doc, META_TAGS[6], descriptionContent),
    ];

    return () => {
      doc.title = previousTitle;
      for (const { element, created, previousContent } of applied) {
        if (created || previousContent === null) {
          element.remove();
        } else {
          element.setAttribute('content', previousContent);
        }
      }
    };
  }, [title, description, type]);
}
