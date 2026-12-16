import { getDocumentAsync } from 'expo-document-picker';

import type { UploadDocumentFile } from '../api/types';

/** Allowed upload MIME types; mirrors the API validation rules. */
export const DOCUMENT_PICKER_TYPES = ['application/pdf', 'image/png', 'image/jpeg'] as const;

/**
 * A picked native document. `size` is forwarded so the UI can pre-validate the
 * 10 MB limit before uploading; the upload API accepts this shape too.
 */
export type PickedDocument =
  UploadDocumentFile | { uri: string; name: string; type?: string; size?: number };

/**
 * Opens the platform document picker and returns a descriptor the upload API
 * can send. On web the picker yields a real `File`; on native it yields the
 * `{ uri, name, type }` form React Native's multipart `FormData` expects.
 * Returns `null` when the user cancels.
 */
export async function pickDocumentFile(): Promise<PickedDocument | null> {
  const result = await getDocumentAsync({
    type: [...DOCUMENT_PICKER_TYPES],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled) return null;
  const asset = result.assets?.[0];
  if (!asset) return null;

  if (asset.file) return asset.file;
  return {
    uri: asset.uri,
    name: asset.name,
    type: asset.mimeType,
    size: asset.size,
  };
}
