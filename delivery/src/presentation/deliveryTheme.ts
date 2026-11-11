import { useColorScheme, type TextStyle } from 'react-native';

export const entryColors = {
  paper: '#F5FCFA', ink: '#16322F', primary: '#17665D',
  ground: '#D9EBE6', road: '#385E62', lane: '#A8C9C6',
  sideStreet: '#B6D1CD', roof: '#91BFB4', roofShade: '#518779',
  secondRoof: '#A7BDD0', secondShade: '#5D8198', trees: '#729A7F',
  treeLight: '#A5BBA2', parcel: '#E8B77C', parcelLine: '#8D5E37',
  destination: '#175F59',
};

const shared = {
  accent: '#216E62', accentEnd: '#185D59', onAccent: '#FFFFFF',
  shadow: '#193B38',
  journeyAction: '#FF9E48', journeyOnAction: '#351B08',
};

const light = {
  ...shared,
  background: '#FFFFFF', surface: '#FFFFFF', ink: '#18312F', muted: '#4B625E',
  primary: '#17665D', soft: '#E1F2ED', border: '#CEDFDA', error: '#A22522',
  feature: '#E9F6F1', onFeature: '#173D38', featureMuted: '#3F615B', metric: '#126356',
  assignedSurface: '#ECEAF7', assignedText: '#514479',
  availableSurface: '#E3F1EA', availableText: '#285D48',
  map: '#DDECE8', mapBlock: '#BCD7CC', mapStreet: '#F7FCFA', mapRoute: '#18695E', mapPin: '#4D5580',
};

const dark: typeof light = {
  ...shared,
  accent: '#A8DECB', accentEnd: '#8ACBB8', onAccent: '#18372F',
  background: '#101C1C', surface: '#192A29', ink: '#EDF8F4', muted: '#BDD1CB',
  primary: '#A8DECB', soft: '#25443E', border: '#3D5751', error: '#FFB4AA',
  feature: '#1F3735', onFeature: '#F0FAF7', featureMuted: '#B9D8CF', metric: '#AFE8D4',
  assignedSurface: '#39354C', assignedText: '#DFD5FD',
  availableSurface: '#254238', availableText: '#BDECD4',
  map: '#213733', mapBlock: '#37584D', mapStreet: '#415A57', mapRoute: '#A8DECB', mapPin: '#D7CBFA',
};

const displayWeight = '900' as const;
const bold = '700' as const;
export const typography = {
  display: { fontSize: 60, fontWeight: displayWeight, letterSpacing: -2.2, fontVariant: ['tabular-nums'] },
  title: { fontSize: 31, fontWeight: displayWeight, letterSpacing: -0.75 },
  heading: { fontSize: 20, fontWeight: bold },
  body: { fontSize: 16, lineHeight: 23 },
  label: { fontSize: 14, fontWeight: bold },
  action: { fontSize: 16, fontWeight: bold },
} satisfies Record<string, TextStyle>;

export type DeliveryColors = typeof light;

export function useDeliveryTheme() {
  const isDark = useColorScheme() === 'dark';
  return { colors: isDark ? dark : light, isDark };
}
