import type { CSSProperties } from 'react';
import type { SliderProps } from './slider.types';
export function Slider({ label, value, max, onChange, valueText }: SliderProps) {
  return (
    <input
      aria-label={label}
      aria-valuetext={valueText}
      className="saffron-range"
      type="range"
      min={0}
      max={Math.max(1, max)}
      step={1}
      value={value}
      disabled={max <= 0}
      onChange={(event) => onChange(Number(event.target.value))}
      style={
        {
          width: '100%',
          minHeight: 44,
          margin: 0,
          '--range-fill': `${max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0}%`,
          cursor: max > 0 ? 'pointer' : 'default',
        } as CSSProperties
      }
    />
  );
}
