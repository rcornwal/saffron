import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import { AccessibilityInfo, Platform, View, useColorScheme } from 'react-native';
import { vars } from 'nativewind';
import { solidToneColors, darkToneColors, type ColorName } from '@/lib/palette';

export type Appearance = 'system' | 'light' | 'dark';
const light = {
  background: '240 14% 97%',
  foreground: '240 8% 10%',
  card: '0 0% 100%',
  primary: '262.12 83.33% 57.84%',
  action: '262.12 83.33% 57.84%',
  'action-foreground': '0 0% 100%',
  'primary-foreground': '0 0% 100%',
  secondary: '240 8% 94%',
  'secondary-foreground': '240 8% 12%',
  muted: '240 8% 94%',
  'muted-foreground': '240 4% 43%',
  accent: '262 100% 97%',
  'accent-foreground': '262 60% 35%',
  border: '240 6% 88%',
  input: '240 6% 85%',
  ring: '262.12 83.33% 57.84%',
  destructive: '0 70% 42%',
};
const dark = {
  background: '240 12% 7%',
  foreground: '240 8% 96%',
  card: '240 8% 12%',
  primary: '260.4 100% 80.39%',
  action: '262.12 83.33% 57.84%',
  'action-foreground': '0 0% 100%',
  'primary-foreground': '263 50% 12%',
  secondary: '240 7% 18%',
  'secondary-foreground': '240 8% 94%',
  muted: '240 7% 18%',
  'muted-foreground': '240 5% 65%',
  accent: '263 28% 20%',
  'accent-foreground': '263 95% 85%',
  border: '240 7% 23%',
  input: '240 7% 27%',
  ring: '260.4 100% 80.39%',
  destructive: '0 85% 73%',
};
const tones = { light: solidToneColors, dark: darkToneColors };
type ThemeValue = {
  appearance: Appearance;
  setAppearance: (value: Appearance) => void;
  isDark: boolean;
  reducedMotion: boolean;
  variables: ReturnType<typeof vars>;
  colors: { foreground: string; muted: string; primary: string; card: string; border: string };
  tones: Record<ColorName, string>;
  solidTones: typeof tones.light;
};
const ThemeContext = createContext<ThemeValue | null>(null);
export function ThemeProvider({ children }: PropsWithChildren) {
  const system = useColorScheme();
  const [appearance, setAppearance] = useState<Appearance>('light');
  const isDark = appearance === 'system' ? system === 'dark' : appearance === 'dark';
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      Platform.OS === 'web' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setReducedMotion(value);
    });
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReducedMotion,
    );
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  const tokens = isDark ? dark : light;
  const style = useMemo(
    () =>
      vars(Object.fromEntries(Object.entries(tokens).map(([key, value]) => [`--${key}`, value]))),
    [tokens],
  );
  const colors = isDark
    ? {
        foreground: '#f4f4f6',
        muted: '#a3a3ad',
        primary: '#bd9bff',
        card: '#1c1c21',
        border: '#37373f',
      }
    : {
        foreground: '#18181c',
        muted: '#696973',
        primary: '#7c3aed',
        card: '#ffffff',
        border: '#dedee3',
      };
  return (
    <ThemeContext.Provider
      value={{
        appearance,
        setAppearance,
        isDark,
        reducedMotion,
        variables: style,
        colors,
        tones: tones[isDark ? 'dark' : 'light'],
        solidTones: tones.light,
      }}
    >
      <View className="flex-1 bg-background" style={style}>
        {children}
      </View>
    </ThemeContext.Provider>
  );
}
export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme requires ThemeProvider');
  return value;
}
