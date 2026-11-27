import type { ComponentProps } from 'react';
import { Text } from './text';
import { cn } from '@/lib/utils';

const sizes = {
  hero: 'text-[40px] leading-[48px] tracking-tight',
  stat: 'text-2xl leading-[30px] tracking-tight',
};
export function Amount({
  size = 'hero',
  className,
  ...props
}: ComponentProps<typeof Text> & { size?: keyof typeof sizes }) {
  return <Text {...props} className={cn('font-semibold tabular-nums', sizes[size], className)} />;
}
