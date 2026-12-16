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
};

export type TabName = keyof MainTabParamList;
