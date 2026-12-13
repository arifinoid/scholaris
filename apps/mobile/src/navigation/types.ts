export type MainTabParamList = {
  Directory: undefined;
  Tracker: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Main: { screen?: keyof MainTabParamList } | undefined;
  Detail: { slug: string };
  Login: undefined;
};

export type TabName = keyof MainTabParamList;
