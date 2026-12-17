import type { NavigatorScreenParams } from '@react-navigation/native';

export type MainTabParamList = {
  Directory: undefined;
  Tracker: undefined;
  Notifications: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Main: NavigatorScreenParams<MainTabParamList>;
  Detail: { slug: string };
  ApplicationDetail: { id: number };
  Login: undefined;
  /** Admin console. Every admin screen renders `AdminGate` first. */
  Admin: undefined;
  AdminScholarships: undefined;
  /** `id` omitted means "create a new scholarship". */
  AdminScholarshipEdit: { id?: number };
  AdminSources: undefined;
  /** `id` omitted means "create a new source". */
  AdminSourceEdit: { id?: number };
  AdminScrapeRuns: undefined;
  AdminScrapeRunDetail: { id: number };
  AdminReports: undefined;
  AdminReportDetail: { id: number };
};

export type TabName = keyof MainTabParamList;
