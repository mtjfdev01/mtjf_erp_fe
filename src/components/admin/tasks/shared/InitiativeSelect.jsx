import React, { useEffect, useState } from 'react';
import axiosInstance from '../../../../utils/axios';

const InitiativeSelect = ({ value, onChange }) => {
  const [options, setOptions] = useState([]);

  useEffect(() => {
    let cancelled = false;
    axiosInstance
      .get('/initiatives/options')
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res.data?.data) ? res.data.data : [];
        setOptions(
          rows.filter(
            (item) =>
              item.type === 'new_initiative' &&
              (item.status !== 'Done' || String(item.id) === String(value)),
          ),
        );
      })
      .catch(() => {
        if (!cancelled) setOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [value]);

  if (!options.length && !value) return null;

  return (
    <label className="task-initiative-select">
      <span>Initiative</span>
      <select
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">No initiative</option>
        {options.map((item) => (
          <option key={item.id} value={item.id}>
            {item.title}
          </option>
        ))}
      </select>
    </label>
  );
};

export default InitiativeSelect;
