import { addMonths, monthLabel } from '../utils/dates';

interface Props {
  value: Date;
  onChange: (d: Date) => void;
}

export default function MonthNavigator({ value, onChange }: Props) {
  return (
    <div className="month-nav">
      <button
        type="button"
        className="btn subtle"
        aria-label="Previous month"
        onClick={() => onChange(addMonths(value, -1))}
      >
        ←
      </button>
      <span className="month-label">{monthLabel(value)}</span>
      <button
        type="button"
        className="btn subtle"
        aria-label="Next month"
        onClick={() => onChange(addMonths(value, 1))}
      >
        →
      </button>
    </div>
  );
}