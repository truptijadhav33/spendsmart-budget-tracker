import { useEffect, useState } from 'react';
import { formatMonthLabel, isMonthString } from '../utils/dates.js';

export default function MonthSelector({ month, onChange, disabled }) {
  const [draft, setDraft] = useState(month);

  useEffect(() => {
    setDraft(month);
  }, [month]);

  function handleChange(event) {
    const { value } = event.target;
    setDraft(value);

    if (isMonthString(value) && value !== month) {
      onChange(value);
    }
  }

  function handleBlur() {
    if (!isMonthString(draft)) {
      setDraft(month);
    }
  }

  return (
    <section className="month-picker" aria-label="Month filter">
      <div className="month-field">
        <label htmlFor="month-selector">Month</label>
        <input
          id="month-selector"
          type="month"
          value={draft}
          placeholder="YYYY-MM"
          disabled={disabled}
          aria-describedby="month-description"
          onChange={handleChange}
          onBlur={handleBlur}
        />
      </div>
      <p className="month-description" id="month-description">
        Showing expenses for {formatMonthLabel(month)}.
      </p>
    </section>
  );
}
