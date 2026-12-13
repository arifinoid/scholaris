export type ScholarshipStatus = 'draft' | 'open' | 'closed' | 'announced';
export type ScholarshipLevel = 'undergraduate' | 'master' | 'phd';

export interface DocumentRequirement {
  id: string;
  name: string;
  isRequired: boolean;
  description?: string;
}

export interface ApplicationStep {
  order: number;
  title: string;
  description?: string;
  offsetDays?: number;
}

export interface TimelineEvent {
  date: string;
  label: string;
  description?: string;
}

export interface ScholarshipSource {
  name: string;
  url: string;
  country: string;
}

export interface Scholarship {
  id: string;
  slug: string;
  name: string;
  provider: string;
  country: string;
  level: ScholarshipLevel;
  funding: string;
  status: ScholarshipStatus;
  deadline: string;
  announcedAt?: string;
  duration?: string;
  language?: string;
  eligibilitySummary?: string;
  benefits?: string[];
  url: string;
  source: ScholarshipSource;
  documents: DocumentRequirement[];
  steps: ApplicationStep[];
  timeline: TimelineEvent[];
}

/**
 * Placeholder data until `GET /api/v1/scholarships` is wired. Field names and
 * enum values mirror TECH_SPEC §4–§5 so the swap to the REST API is mechanical.
 */
export const scholarships: Scholarship[] = [
  {
    id: '1',
    slug: 'gks-2027',
    name: 'Global Korea Scholarship (GKS)',
    provider: 'National Institute for International Education (NIIED)',
    country: 'South Korea',
    level: 'undergraduate',
    funding: 'full',
    status: 'open',
    deadline: '2027-04-30T23:59:59.000Z',
    announcedAt: '2027-10-15T00:00:00.000Z',
    duration: '4 years',
    language: 'Korean / English',
    eligibilitySummary: 'Graduates by 2027, under 25, good academic record.',
    benefits: ['Full tuition', 'Monthly allowance', 'Airfare', 'Korean language training'],
    url: 'https://example.com/gks',
    source: {
      name: 'NIIED GKS portal',
      url: 'https://example.com/gks',
      country: 'South Korea',
    },
    documents: [
      { id: 'd1', name: 'Certificate of graduation', isRequired: true },
      { id: 'd2', name: 'Academic transcript', isRequired: true },
      { id: 'd3', name: 'Personal statement', isRequired: true },
      { id: 'd4', name: 'Recommendation letter', isRequired: false },
    ],
    steps: [
      {
        order: 1,
        title: 'Apply to embassy track',
        description: 'Submit through the Korean embassy.',
        offsetDays: 30,
      },
      { order: 2, title: 'Pass first-round selection', offsetDays: 45 },
      { order: 3, title: 'Apply to university track', offsetDays: 60 },
    ],
    timeline: [
      { date: '2027-02-01T00:00:00.000Z', label: 'Application opens' },
      { date: '2027-04-30T00:00:00.000Z', label: 'Application deadline' },
      { date: '2027-10-15T00:00:00.000Z', label: 'Result announcement' },
    ],
  },
  {
    id: '2',
    slug: 'stipendium-hungaricum-2027',
    name: 'Stipendium Hungaricum',
    provider: 'Tempus Public Foundation',
    country: 'Hungary',
    level: 'master',
    funding: 'full',
    status: 'open',
    deadline: '2027-01-15T23:59:59.000Z',
    duration: '2 years',
    language: 'English',
    eligibilitySummary: 'Bachelor graduates under 35, minimum GPA requirement.',
    benefits: [
      'Full tuition',
      'Monthly stipend',
      'Dormitory or housing allowance',
      'Health insurance',
    ],
    url: 'https://example.com/stipendium',
    source: {
      name: 'Stipendium Hungaricum portal',
      url: 'https://example.com/stipendium',
      country: 'Hungary',
    },
    documents: [
      { id: 'd1', name: 'Motivation letter', isRequired: true },
      { id: 'd2', name: 'Transcript of records', isRequired: true },
      { id: 'd3', name: 'Language certificate', isRequired: true },
    ],
    steps: [
      { order: 1, title: 'Online application', offsetDays: 30 },
      { order: 2, title: 'Entrance exam', offsetDays: 60 },
      { order: 3, title: 'Scholarship decision', offsetDays: 120 },
    ],
    timeline: [
      { date: '2026-11-15T00:00:00.000Z', label: 'Application opens' },
      { date: '2027-01-15T00:00:00.000Z', label: 'Application deadline' },
      { date: '2027-07-01T00:00:00.000Z', label: 'Result announcement' },
    ],
  },
  {
    id: '3',
    slug: 'ytb-turkey-burslari-2027',
    name: 'Türkiye Burslari',
    provider: 'YTB (Presidency for Turks Abroad)',
    country: 'Turkey',
    level: 'undergraduate',
    funding: 'full',
    status: 'open',
    deadline: '2027-02-20T23:59:59.000Z',
    duration: '1 year language + degree',
    language: 'Turkish / English',
    eligibilitySummary: 'Minimum 17 years old, high school graduate.',
    benefits: ['Full tuition', 'Monthly stipend', 'Health insurance', 'Turkish language course'],
    url: 'https://example.com/ytb',
    source: {
      name: 'Türkiye Burslari portal',
      url: 'https://example.com/ytb',
      country: 'Turkey',
    },
    documents: [
      { id: 'd1', name: 'Passport', isRequired: true },
      { id: 'd2', name: 'Diploma', isRequired: true },
      { id: 'd3', name: 'Photo', isRequired: true },
    ],
    steps: [
      { order: 1, title: 'Candidate registration', offsetDays: 15 },
      { order: 2, title: 'Evaluation and interview', offsetDays: 60 },
    ],
    timeline: [
      { date: '2027-01-10T00:00:00.000Z', label: 'Application opens' },
      { date: '2027-02-20T00:00:00.000Z', label: 'Application deadline' },
      { date: '2027-09-01T00:00:00.000Z', label: 'Result announcement' },
    ],
  },
  {
    id: '4',
    slug: 'mext-japan-2027',
    name: 'MEXT Recommendation Scholarship',
    provider: 'Ministry of Education, Japan',
    country: 'Japan',
    level: 'master',
    funding: 'full',
    status: 'closed',
    deadline: '2026-04-30T23:59:59.000Z',
    duration: '2 years',
    language: 'Japanese / English',
    eligibilitySummary: 'Bachelor graduates under 35, research proposal required.',
    benefits: ['Full tuition', 'Monthly allowance', 'Airfare'],
    url: 'https://example.com/mext',
    source: {
      name: 'MEXT portal',
      url: 'https://example.com/mext',
      country: 'Japan',
    },
    documents: [
      { id: 'd1', name: 'Research proposal', isRequired: true },
      { id: 'd2', name: 'Transcript', isRequired: true },
      { id: 'd3', name: 'Health certificate', isRequired: true },
    ],
    steps: [
      { order: 1, title: 'Apply via embassy', offsetDays: 60 },
      { order: 2, title: 'Written exam and interview', offsetDays: 120 },
    ],
    timeline: [
      { date: '2026-02-01T00:00:00.000Z', label: 'Application opens' },
      { date: '2026-04-30T00:00:00.000Z', label: 'Application deadline' },
    ],
  },
  {
    id: '5',
    slug: 'daad-epos-2027',
    name: 'DAAD EPOS Development-Related Postgraduate Courses',
    provider: 'German Academic Exchange Service (DAAD)',
    country: 'Germany',
    level: 'phd',
    funding: 'full',
    status: 'announced',
    deadline: '2026-10-31T23:59:59.000Z',
    announcedAt: '2027-03-01T00:00:00.000Z',
    duration: '3-4 years',
    language: 'English / German',
    eligibilitySummary: 'Master graduates with at least 2 years professional experience.',
    benefits: ['Monthly stipend', 'Travel allowance', 'Health insurance'],
    url: 'https://example.com/daad',
    source: {
      name: 'DAAD scholarship database',
      url: 'https://example.com/daad',
      country: 'Germany',
    },
    documents: [
      { id: 'd1', name: 'CV', isRequired: true },
      { id: 'd2', name: 'Letter of motivation', isRequired: true },
      { id: 'd3', name: 'Employment reference', isRequired: true },
      { id: 'd4', name: 'Research proposal', isRequired: false },
    ],
    steps: [
      { order: 1, title: 'Select up to 2 courses', offsetDays: 30 },
      { order: 2, title: 'Submit application', offsetDays: 60 },
      { order: 3, title: 'Selection committee review', offsetDays: 120 },
    ],
    timeline: [
      { date: '2026-08-01T00:00:00.000Z', label: 'Application opens' },
      { date: '2026-10-31T00:00:00.000Z', label: 'Application deadline' },
      { date: '2027-03-01T00:00:00.000Z', label: 'Result announcement' },
    ],
  },
  {
    id: '6',
    slug: 'asi-fellowship-2027',
    name: 'ASEAN International Student Mobility (AIMS) Award',
    provider: 'ASEAN University Network',
    country: 'Malaysia',
    level: 'undergraduate',
    funding: 'partial',
    status: 'draft',
    deadline: '2027-06-30T23:59:59.000Z',
    duration: '1 semester',
    language: 'English',
    eligibilitySummary: 'Currently enrolled undergraduate student.',
    benefits: ['Tuition waiver', 'Monthly allowance'],
    url: 'https://example.com/aims',
    source: {
      name: 'ASEAN University Network',
      url: 'https://example.com/aims',
      country: 'Malaysia',
    },
    documents: [
      { id: 'd1', name: 'Student card', isRequired: true },
      { id: 'd2', name: 'Transcript', isRequired: true },
    ],
    steps: [{ order: 1, title: 'Nomination by home university', offsetDays: 45 }],
    timeline: [{ date: '2027-05-01T00:00:00.000Z', label: 'Application opens' }],
  },
];

export const uniqueCountries = Array.from(new Set(scholarships.map((s) => s.country))).sort();
export const uniqueLevels = Array.from(new Set(scholarships.map((s) => s.level))).sort();
export const uniqueProviders = Array.from(new Set(scholarships.map((s) => s.provider))).sort();
