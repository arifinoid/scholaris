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
  /** Account creation. Pushed from `Login`; a successful sign-up resets to `Main`. */
  Register: undefined;
  /** Admin console. Every admin screen renders `AdminGate` first. */
  Admin: undefined;
  AdminScholarships: undefined;
  /**
   * `id` omitted means "create a new scholarship". A deep link delivers it as a
   * string; screens normalise it with `routeId`.
   */
  AdminScholarshipEdit: { id?: number | string };
  AdminSources: undefined;
  /** `id` omitted means "create a new source". */
  AdminSourceEdit: { id?: number | string };
  AdminScrapeRuns: undefined;
  AdminScrapeRunDetail: { id: number | string };
  AdminReports: undefined;
  AdminReportDetail: { id: number | string };
};

export type TabName = keyof MainTabParamList;
