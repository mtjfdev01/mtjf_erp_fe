import React, { createContext, useContext, useMemo, useState } from 'react';
import { getPktDateParts } from '../utils/pakistanTime';

function monthStartEndYmd(d = new Date()) {
  const { year, month } = getPktDateParts(d);
  const pad = (n) => String(n).padStart(2, '0');
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    from: `${year}-${pad(month)}-01`,
    to: `${year}-${pad(month)}-${pad(lastDay)}`,
  };
}

const DashboardDateRangeContext = createContext(null);

export const DashboardDateRangeProvider = ({ children, initialRange }) => {
  const defaultRange = initialRange || monthStartEndYmd(new Date());
  const [globalRange, setGlobalRange] = useState(defaultRange);
  const [rangeByKey, setRangeByKey] = useState({});

  const value = useMemo(() => {
    const getRange = (key) => rangeByKey[key] || globalRange;

    const setRange = (key, range) => {
      setRangeByKey((prev) => ({ ...prev, [key]: range }));
    };

    const applyToAll = (range) => {
      setGlobalRange(range);
      setRangeByKey({});
    };

    return {
      globalRange,
      rangeByKey,
      getRange,
      setRange,
      applyToAll,
    };
  }, [globalRange, rangeByKey]);

  return <DashboardDateRangeContext.Provider value={value}>{children}</DashboardDateRangeContext.Provider>;
};

export const useDashboardDateRange = () => {
  const ctx = useContext(DashboardDateRangeContext);
  if (!ctx) {
    throw new Error('useDashboardDateRange must be used within DashboardDateRangeProvider');
  }
  return ctx;
};

