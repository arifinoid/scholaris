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
  /** Set by `POST /admin/scholarships/{id}/verify`; null until then. */
  verified_at?: string | null;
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
 * `GET /meta/push` — web push availability. `public_key` is the VAPID
 * application server key the browser subscribes with; it is empty when the
 * channel is disabled.
 */
export interface WebPushConfig {
  enabled: boolean;
  public_key: string;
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

/* ------------------------------------------------------------------ *
 * Admin contract (`/api/v1/admin/*`, TECH_SPEC §5)
 * ------------------------------------------------------------------ */

/**
 * The admin Source representation: the public `Source` plus the scraper
 * wiring an admin can edit.
 */
export interface AdminSource {
  id: number;
  name: string;
  url: string;
  country: string;
  scraper_key: string;
  health_status: SourceHealthStatus;
  last_scraped_at: string | null;
  scrape_interval_minutes: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** `POST /admin/sources` and `PUT /admin/sources/{id}` body. */
export interface SourceInput {
  name: string;
  url: string;
  country: string;
  scraper_key: string;
  health_status: SourceHealthStatus;
  scrape_interval_minutes?: number;
  is_active: boolean;
}

export type ScrapeRunStatus = 'pending' | 'running' | 'success' | 'failed';

/** The source summary nested in a scrape run (fewer fields than `AdminSource`). */
export interface ScrapeRunSource {
  id: number;
  name: string;
  url: string;
  country: string;
  health_status: SourceHealthStatus;
}

/** One `scrape_runs` row as the admin API renders it. */
export interface ScrapeRun {
  id: number;
  source_id: number;
  status: ScrapeRunStatus;
  started_at: string | null;
  finished_at: string | null;
  duration_ms: number;
  fetched_count: number;
  created_count: number;
  updated_count: number;
  skipped_count: number;
  error: string | null;
  meta: { stale_count: number };
  created_at: string;
  updated_at: string;
  source?: ScrapeRunSource | null;
}

export interface ScrapeRunListMeta {
  current_page: number;
  from: number | null;
  to: number | null;
  per_page: number;
  last_page: number;
  total: number;
}

export interface PaginatedScrapeRuns {
  data: ScrapeRun[];
  meta: ScrapeRunListMeta;
}

export interface ScrapeRunListParams {
  source_id?: number;
  status?: ScrapeRunStatus | '';
  page?: number;
  per_page?: number;
}

/**
 * A correction report with the reporter and scholarship the admin API
 * eager-loads. The reporter is a summary: the moderation queue needs a name,
 * never the reporter's account email.
 */
export interface AdminReport extends CorrectionReport {
  user?: { id: number; name: string } | null;
  scholarship?: ScholarshipSummary | null;
}

export interface ReportListMeta {
  current_page: number;
  from: number | null;
  to: number | null;
  per_page: number;
  last_page: number;
  total: number;
}

export interface PaginatedReports {
  data: AdminReport[];
  meta: ReportListMeta;
}

export interface ReportListParams {
  status?: CorrectionReportStatus | '';
  scholarship_id?: number;
  page?: number;
  per_page?: number;
}

/** `PATCH /admin/reports/{id}` body. */
export interface ReviewReportInput {
  status: Extract<CorrectionReportStatus, 'approved' | 'rejected'>;
}

/** `POST /admin/scholarships` body; every column a scholarship row needs. */
export interface ScholarshipInput {
  slug: string;
  name: string;
  provider: string;
  country: string;
  level: ScholarshipLevel;
  funding: Funding;
  status: ScholarshipStatus;
  deadline_at?: string | null;
  announced_at?: string | null;
  duration?: string | null;
  language?: string | null;
  eligibility_summary?: string | null;
  benefits?: string | null;
  url?: string | null;
  source_id?: number | null;
}

/** `PUT /admin/scholarships/{id}` body; only the sent fields are written. */
export type ScholarshipPatch = Partial<ScholarshipInput>;

/** `PATCH /admin/scholarships/{id}/stale` body. */
export interface StaleInput {
  stale_flag: boolean;
}

/** `POST /admin/scholarships/{id}/documents` and `PUT /admin/documents/{id}` body. */
export interface DocumentInput {
  name: string;
  is_required: boolean;
  description?: string | null;
  sort_order: number;
}

/** `POST /admin/scholarships/{id}/steps` and `PUT /admin/steps/{id}` body. */
export interface StepInput {
  order: number;
  title: string;
  description?: string | null;
  offset_days: number;
}

/** `POST /admin/scholarships/{id}/timeline` and `PUT /admin/timeline/{id}` body. */
export interface TimelineEventInput {
  event_date?: string | null;
  label: string;
  description?: string | null;
  source_id?: number | null;
}
