import React, { createContext, useContext, useState } from 'react';

const PeriodContext = createContext(null);

export function PeriodProvider({ children }) {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  return (
    <PeriodContext.Provider value={{ month, setMonth, year, setYear }}>
      {children}
    </PeriodContext.Provider>
  );
}

export function usePeriod() {
  const ctx = useContext(PeriodContext);
  if (!ctx) throw new Error('usePeriod must be used within PeriodProvider');
  return ctx;
}