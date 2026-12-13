export type ApplicationStatus =
  | 'researching'
  | 'documents'
  | 'ready'
  | 'submitted'
  | 'interview'
  | 'accepted'
  | 'rejected'
  | 'withdrawn';

export type DocumentStatus = 'missing' | 'draft' | 'ready' | 'uploaded';

export interface UserApplication {
  id: string;
  scholarshipSlug: string;
  status: ApplicationStatus;
  notes?: string;
  appliedAt?: string;
  currentStep?: number;
  documentStatuses: Record<string, DocumentStatus>;
}

/** Placeholder tracker rows until `/me/applications` is wired. */
export const applications: UserApplication[] = [
  {
    id: 'a1',
    scholarshipSlug: 'gks-2027',
    status: 'documents',
    notes: 'Waiting for the apostilled diploma.',
    currentStep: 2,
    documentStatuses: {
      d1: 'ready',
      d2: 'ready',
      d3: 'draft',
      d4: 'missing',
    },
  },
  {
    id: 'a2',
    scholarshipSlug: 'stipendium-hungaricum-2027',
    status: 'researching',
    notes: 'Compare two master programs.',
    documentStatuses: {
      d1: 'draft',
      d2: 'ready',
      d3: 'missing',
    },
  },
  {
    id: 'a3',
    scholarshipSlug: 'ytb-turkey-burslari-2027',
    status: 'submitted',
    appliedAt: '2026-11-02T00:00:00.000Z',
    notes: 'Application number 2026-0123.',
    documentStatuses: {
      d1: 'uploaded',
      d2: 'uploaded',
      d3: 'uploaded',
    },
  },
];
