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

/**
 * The public Source representation. The scholarship detail and application
 * summaries embed it; the scholarship list omits it, so `source` is absent from
 * list rows rather than null.
 */
export interface Source {
  id: number;
  name: string;
  url: string;
  country: string;
  health_status: SourceHealthStatus;
  /** Only the scholarship detail carries the scrape timestamp. */
  last_scraped_at?: string | null;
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

/** Lifecycle of a user's application to a scholarship. */
export type ApplicationStatus =
  | 'researching'
  | 'documents'
  | 'ready'
  | 'submitted'
  | 'interview'
  | 'accepted'
  | 'rejected'
  | 'withdrawn';

/** State of a single required document inside an application. */
export type DocumentStatus = 'missing' | 'draft' | 'ready' | 'uploaded';

/** Per-application document counters, derived server-side. */
export interface ApplicationProgress {
  total: number;
  ready: number;
  uploaded: number;
  missing: number;
  draft: number;
}

/** A document requirement joined with the user's progress for one application. */
export interface ApplicationDocument {
  id: number;
  document_id: number;
  name: string;
  is_required: boolean;
  description: string | null;
  status: DocumentStatus;
  file_path: string | null;
  note: string | null;
  updated_at: string;
}

/**
 * Compact scholarship payload embedded in application resources. It omits the
 * full scholarship detail collections (documents, steps, timeline).
 */
export interface ScholarshipSummary {
  id: number;
  slug: string;
  name: string;
  provider: string;
  country: string;
  level: ScholarshipLevel;
  funding: Funding;
  status: ScholarshipStatus;
  deadline_at: string | null;
  url: string | null;
  source: Source | null;
}

/** A tracked application. List rows omit `documents`; the detail includes it. */
export interface UserApplication {
  id: number;
  status: ApplicationStatus;
  current_step: number | null;
  notes: string | null;
  applied_at: string | null;
  created_at: string;
  updated_at: string;
  scholarship: ScholarshipSummary;
  progress: ApplicationProgress;
  documents?: ApplicationDocument[];
}

export interface ApplicationListMeta {
  current_page: number;
  from: number | null;
  to: number | null;
  per_page: number;
  last_page: number;
  total: number;
}

export interface PaginatedApplications {
  data: UserApplication[];
  meta: ApplicationListMeta;
}

export interface ApplicationListParams {
  page?: number;
  per_page?: number;
}

/** `POST /me/applications` body. */
export interface CreateApplicationInput {
  scholarship_id: number;
  status?: ApplicationStatus;
  notes?: string;
}

/** `PATCH /me/applications/{id}` body; only sent fields are written. */
export interface UpdateApplicationInput {
  status?: ApplicationStatus;
  current_step?: number | null;
  notes?: string | null;
  applied_at?: string | null;
}

/** `PATCH /me/documents/{id}` body. */
export interface UpdateDocumentInput {
  status?: DocumentStatus;
  note?: string | null;
}

/** A picked file: a web `File` or a native `{ uri, name, type }` descriptor. */
export type UploadDocumentFile = File | { uri: string; name: string; type?: string };

/** Options returned by `GET /meta/filters`. */
export interface ScholarshipFilters {
  countries: string[];
  levels: string[];
  providers: string[];
}

/**
 * Hours before a deadline at which a reminder fires. The API stores the
 * user's selection sorted descending and deduplicated.
 */
export type ReminderOffsets = number[];

/** The authenticated profile returned by `GET /me`. */
export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'user' | 'admin';
  /**
   * Preferred UI locale. Login, registration, and `GET /me` return the same
   * resource, so a session is localized without waiting for the profile fetch.
   */
  locale?: string;
  /** Master switch for the reminder pipeline; defaults to `true`. */
  reminders_enabled?: boolean;
  /** Selected preset hours before each deadline. */
  reminder_offsets?: ReminderOffsets;
}

/** `PATCH /me` body: locale plus reminder preferences. */
export interface UpdateProfileInput {
  locale?: string;
  reminders_enabled?: boolean;
  reminder_offsets?: ReminderOffsets;
}

export interface AuthSession {
  user: AuthUser;
  token: string;
}

/** An in-app notification (deadline reminders land here). */
export interface AppNotification {
  id: number;
  /** Notification family, e.g. `deadline`. */
  kind: string;
  title: string;
  body: string;
  read_at: string | null;
  created_at: string;
}

export interface NotificationListMeta {
  current_page: number;
  from: number | null;
  to: number | null;
  per_page: number;
  last_page: number;
  total: number;
  /** Unread notifications for the current user, independent of filters. */
  unread_count: number;
}

export interface PaginatedNotifications {
  data: AppNotification[];
  meta: NotificationListMeta;
}

export interface NotificationListParams {
  page?: number;
  per_page?: number;
  /** Filter by read state; omit for all. */
  read?: boolean;
}

/** Push platforms the API accepts when registering an Expo push token. */
export type PushPlatform = 'ios' | 'android' | 'web';

/** An Expo push token registered to the signed-in user. */
export interface PushToken {
  id: number;
  token: string;
  platform: PushPlatform;
  created_at: string;
}

/**
 * Scholarship fields a correction report may target. These are the API's enum
 * values (TECH_SPEC §4 `CorrectionReport`); the UI localizes them.
 */
export type CorrectionReportField =
  | 'name'
  | 'provider'
  | 'country'
  | 'level'
  | 'funding'
  | 'status'
  | 'deadline_at'
  | 'announced_at'
  | 'duration'
  | 'language'
  | 'eligibility_summary'
  | 'benefits'
  | 'url'
  | 'other';

/** Moderation state of a correction report. */
export type CorrectionReportStatus = 'pending' | 'approved' | 'rejected';

/** A user-submitted correction report about one scholarship field. */
export interface CorrectionReport {
  id: number;
  user_id: number;
  scholarship_id: number;
  field: CorrectionReportField;
  message: string;
  status: CorrectionReportStatus;
  reviewed_by?: number | null;
  created_at: string;
  updated_at: string;
}

/** `POST /scholarships/{id}/report` body. */
export interface CreateReportInput {
  field: CorrectionReportField;
  message: string;
}
