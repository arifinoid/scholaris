import { Platform } from 'react-native';
import { renderHook } from '@testing-library/react-native';

import { useDocumentMeta } from '../src/utils/useDocumentMeta';

type MetaAttribute = 'name' | 'property';

interface FakeMeta {
  attribute: MetaAttribute;
  key: string;
  content: string | null;
  removed: boolean;
  setAttribute: (name: string, value: string) => void;
  getAttribute: (name: string) => string | null;
  remove: () => void;
}

/** Minimal stand-in for the DOM APIs `useDocumentMeta` touches. */
function createMeta(attribute: MetaAttribute, key: string, content: string | null): FakeMeta {
  const element: FakeMeta = {
    attribute,
    key,
    content,
    removed: false,
    setAttribute(name, value) {
      if (name === 'content') element.content = value;
      else if (name === 'name') {
        element.attribute = 'name';
        element.key = value;
      } else if (name === 'property') {
        element.attribute = 'property';
        element.key = value;
      }
    },
    getAttribute(name) {
      return name === 'content' ? element.content : null;
    },
    remove() {
      element.removed = true;
    },
  };
  return element;
}

function createDocument(title: string) {
  const elements: FakeMeta[] = [];
  const doc = {
    title,
    head: {
      querySelector(selector: string) {
        const match = /^(name|property)="([^"]+)"$/.exec(selector);
        if (!match) return null;
        return (
          elements.find(
            (element) =>
              !element.removed && element.attribute === match[1] && element.key === match[2],
          ) ?? null
        );
      },
      appendChild(element: FakeMeta) {
        elements.push(element);
      },
    },
    createElement() {
      return createMeta('name', '', null);
    },
  };
  return { doc, elements };
}

describe('useDocumentMeta', () => {
  let doc: ReturnType<typeof createDocument>['doc'];
  let elements: FakeMeta[];

  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'web');
    ({ doc, elements } = createDocument('Scholaris'));
    (globalThis as { document?: unknown }).document = doc;
  });

  afterEach(() => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    delete (globalThis as { document?: unknown }).document;
  });

  function metaContent(attribute: MetaAttribute, key: string): string | null {
    return (
      elements.find(
        (element) => !element.removed && element.attribute === attribute && element.key === key,
      )?.content ?? null
    );
  }

  it('does nothing on native', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');

    await renderHook(() =>
      useDocumentMeta({ title: 'Directory', description: 'Find scholarships' }),
    );

    expect(doc.title).toBe('Scholaris');
    expect(elements).toHaveLength(0);
  });

  it('sets the title and all social meta tags on web', async () => {
    await renderHook(() =>
      useDocumentMeta({
        title: 'Scholarship Directory',
        description: 'Find fully-funded scholarships',
      }),
    );

    expect(doc.title).toBe('Scholarship Directory');
    expect(metaContent('name', 'description')).toBe('Find fully-funded scholarships');
    expect(metaContent('property', 'og:title')).toBe('Scholarship Directory');
    expect(metaContent('property', 'og:description')).toBe('Find fully-funded scholarships');
    expect(metaContent('property', 'og:type')).toBe('website');
    expect(metaContent('name', 'twitter:card')).toBe('summary');
    expect(metaContent('name', 'twitter:title')).toBe('Scholarship Directory');
    expect(metaContent('name', 'twitter:description')).toBe('Find fully-funded scholarships');
  });

  it('updates the tags when the inputs change', async () => {
    const { rerender } = await renderHook<void, { title: string; description: string }>(
      ({ title, description }) => useDocumentMeta({ title, description }),
      { initialProps: { title: 'First', description: 'first' } },
    );

    await rerender({ title: 'Second', description: 'second' });

    expect(doc.title).toBe('Second');
    expect(metaContent('property', 'og:title')).toBe('Second');
    expect(metaContent('name', 'description')).toBe('second');
  });

  it('restores the previous title and tag contents on unmount', async () => {
    elements.push(
      createMeta('name', 'description', 'old description'),
      createMeta('property', 'og:title', 'old og:title'),
      createMeta('name', 'twitter:card', 'summary_large_image'),
    );

    const { unmount } = await renderHook(() =>
      useDocumentMeta({ title: 'New title', description: 'new description' }),
    );

    await unmount();

    expect(doc.title).toBe('Scholaris');
    expect(metaContent('name', 'description')).toBe('old description');
    expect(metaContent('property', 'og:title')).toBe('old og:title');
    expect(metaContent('name', 'twitter:card')).toBe('summary_large_image');
    // Tags that did not exist before the hook ran are removed again.
    expect(metaContent('property', 'og:description')).toBeNull();
    expect(metaContent('name', 'twitter:title')).toBeNull();
  });
});
