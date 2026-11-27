export type SliderProps = {
  label: string;
  value: number;
  max: number;
  valueText?: string;
  onChange: (value: number) => void;
};
