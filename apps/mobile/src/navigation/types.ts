export type MainTabParamList = {
  Directory: undefined;
  Tracker: undefined;
  Notifications: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Main: { screen?: keyof MainTabParamList } | undefined;
  Detail: { slug: string };
  ApplicationDetail: { id: number };
  Login: undefined;
};

export type TabName = keyof MainTabParamList;
