/**
 * API contract types for Scholaris.
 *
 * Field names mirror the JSON returned by the Laravel for Go API under
 * `/api/v1` (TECH_SPEC §4–§5): snake_case, UTC ISO-8601 datetimes, English
 * enum slugs. The client maps enum slugs to localized labels at render time.
 */

export type ScholarshipStatus = 'draft' | 'open' | 'closed' | 'announced';

/** Education level. The API uses the Indonesian degree codes s1/s2/s3. */
export type ScholarshipLevel = 's1' | 's2' | 's3';

export type Funding = 'fully' | 'partial' | 'unknown';

export type SourceHealthStatus = 'unknown' | 'healthy' | 'degraded' | 'down';

export interface Source {
  id: number;
  name: string;
  url: string;
  country: string;
  health_status: SourceHealthStatus;
  last_scraped_at: string | null;
  /** Present on list rows (full Source); omitted by the detail payload. */
  scraper_key?: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface DocumentRequirement {
  id: number;
  scholarship_id: number;
  name: string;
  is_required: boolean;
  description: string | null;
  sort_order: number;
}

export interface ApplicationStep {
  id: number;
  scholarship_id: number;
  order: number;
  title: string;
  description: string | null;
  offset_days: number;
}

export interface TimelineEvent {
  id: number;
  scholarship_id: number;
  event_date: string | null;
  label: string;
  description: string | null;
}

/**
 * A scholarship row. List endpoints return the scalar columns plus `source`;
 * the detail endpoint additionally embeds `documents`, `steps` and `timeline`.
 */
export interface Scholarship {
  id: number;
  slug: string;
  name: string;
  provider: string;
  country: string;
  level: ScholarshipLevel;
  funding: Funding;
  status: ScholarshipStatus;
  deadline_at: string | null;
  announced_at: string | null;
  duration: string | null;
  language: string | null;
  eligibility_summary: string | null;
  /** The API stores benefits as text; parse with `parseBenefits`. */
  benefits: string | null;
  url: string | null;
  source_id?: number | null;
  stale_flag: boolean;
  created_at: string;
  updated_at: string;
  source?: Source | null;
  documents?: DocumentRequirement[];
  steps?: ApplicationStep[];
  timeline?: TimelineEvent[];
}

export interface ScholarshipListMeta {
  current_page: number;
  from: number | null;
  to: number | null;
  per_page: number;
  last_page: number;
  total: number;
}

export interface PaginatedScholarships {
  data: Scholarship[];
  meta: ScholarshipListMeta;
}

export interface ScholarshipListParams {
  country?: string;
  level?: string;
  status?: string;
  q?: string;
  sort?: string;
  page?: number;
  per_page?: number;
}

/** Options returned by `GET /meta/filters`. */
export interface ScholarshipFilters {
  countries: string[];
  levels: string[];
  providers: string[];
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'user' | 'admin';
}

export interface AuthSession {
  user: AuthUser;
  token: string;
}
