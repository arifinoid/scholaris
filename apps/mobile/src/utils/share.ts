import { Platform, Share } from 'react-native';

/** Web path (without a leading slash) that opens a scholarship's detail screen. */
export const SCHOLARSHIP_PATH = 'scholarships/';

/** Native custom scheme registered in `app.json`. */
export const APP_SCHEME = 'scholaris://';

export interface ScholarshipShareInput {
  slug: string;
  name: string;
  /** The scholarship's official source URL (native only). */
  url?: string | null;
}

/**
 * The URL attached to a shared scholarship. On web it is the shareable page
 * (`origin` + `/scholarships/<slug>`); on native it is the official source URL
 * when present, falling back to the `scholaris://` deep link.
 */
export function buildScholarshipShareUrl(slug: string, url?: string | null): string {
  const path = `${SCHOLARSHIP_PATH}${encodeURIComponent(slug)}`;

  if (Platform.OS === 'web') {
    return `${window.location.origin}/${path}`;
  }

  return url ?? `${APP_SCHEME}${path}`;
}

/** Opens the platform share sheet with the scholarship name and its URL. */
export async function shareScholarship({ slug, name, url }: ScholarshipShareInput): Promise<void> {
  const shareUrl = buildScholarshipShareUrl(slug, url);
  await Share.share({ title: name, message: `${name}\n${shareUrl}` });
}
