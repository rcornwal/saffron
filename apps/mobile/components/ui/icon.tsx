import { Platform } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/components/theme/theme-provider';

const paths: Record<string, string> = {
  bank: 'm3 8 9-5 9 5H3ZM5 11v7M10 11v7M14 11v7M19 11v7M3 21h18',
  'chevron-down': 'm6 9 6 6 6-6',
  repeat: 'm17 2 4 4-4 4M3 11V8a2 2 0 0 1 2-2h16M7 22l-4-4 4-4M21 13v3a2 2 0 0 1-2 2H3',
  review: 'M9 6h11M9 12h11M9 18h11M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2',
  split: 'M12 21v-6M12 15 5 8M12 15l7-7M5 8V3M5 3 2 6M5 3l3 3M19 8V3M19 3l-3 3M19 3l3 3',
  menu: 'M4 6h16M4 12h16M4 18h16',
  warning:
    'M10.3 3.8a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3l8-14ZM12 9v4M12 17h.01',
  close: 'm6 6 12 12M18 6 6 18',
  chevron: 'm9 5 7 7-7 7',
  back: 'm14 5-7 7 7 7',
  'credit-card':
    'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM3 10h18M7 15h4',
  calendar:
    'M5 5h14a1 1 0 0 1 1 1v14H4V6a1 1 0 0 1 1-1ZM8 3v4M16 3v4M4 10h16M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01',
  budget: 'M12 3v9h9M20.5 15a9 9 0 1 1-11-11.5M16 3.8a9 9 0 0 1 4.2 4.2',
  sprout: 'M12 21v-9M12 15C5 16 3 11 3 7c6 0 10 2 9 8ZM12 12c0-7 4-9 9-9 0 5-2 9-9 9Z',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3ZM9 7h6M9 11h6M9 15h3',
  income:
    'M3 5h18v14H3ZM3 9a4 4 0 0 0 4-4M17 5a4 4 0 0 0 4 4M3 15a4 4 0 0 1 4 4M17 19a4 4 0 0 1 4-4M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  categories: 'M4 4h6v6H4ZM14 4h6v6h-6ZM4 14h6v6H4ZM14 14h6v6h-6Z',
  settings:
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  users:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM16 4a4 4 0 0 1 0 7M22 21v-2a4 4 0 0 0-3-3.9',
  user: 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
  search: 'M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15ZM16 16l5 5',
  check: 'm5 12 4 4L19 6',
  plus: 'M12 4v16M4 12h16',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11v6M12 7h.01',
  basket: 'm8 3-4 6M16 3l4 6M3 9h18l-2 11H5L3 9ZM9 13v3M15 13v3',
  coffee: 'M4 4h12v10a5 5 0 0 1-10 0V4ZM16 6h2a3 3 0 0 1 0 6h-2M3 21h16',
  car: 'm5 6-3 6v6h20v-6l-3-6H5ZM2 12h20M6 18v3M18 18v3M6 15h.01M18 15h.01',
  bag: 'M5 7h14l1 14H4L5 7ZM8 9V6a4 4 0 0 1 8 0v3',
  house: 'm3 11 9-8 9 8M5 10v11h14V10M9 21v-7h6v7',
  shield: 'm12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Z',
  plane: 'm21 3-7 18-3-8-8-3 18-7ZM11 13 21 3',
  moon: 'M20 14a8 8 0 0 1-10-10 8.5 8.5 0 1 0 10 10Z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5',
};
export function Icon({
  name,
  size = 22,
  color,
  strokeWidth = 1.7,
}: {
  name: string;
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  const theme = useTheme();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color ?? theme.colors.foreground}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      pointerEvents="none"
      {...(Platform.OS === 'web'
        ? { 'aria-hidden': true, focusable: false, tabIndex: -1 }
        : { accessible: false })}
    >
      <Path d={paths[name] ?? paths.receipt} />
    </Svg>
  );
}
