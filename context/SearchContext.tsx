import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { SearchParams } from '../types';
import { addDays, todayISO } from '../lib/format';

interface SearchContextValue {
  params: SearchParams;
  setParams: (patch: Partial<SearchParams>) => void;
  replaceParams: (params: SearchParams) => void;
  reset: () => void;
  activeFilterCount: number;
}

const DEFAULTS: SearchParams = { sort: 'recommended' };

const SearchContext = createContext<SearchContextValue | null>(null);

export function useSearch(): SearchContextValue {
  const ctx = useContext(SearchContext);
  if (!ctx) throw new Error('useSearch must be used inside SearchProvider');
  return ctx;
}

export function SearchProvider({ children }: { children: React.ReactNode }) {
  const [params, setParamsState] = useState<SearchParams>(DEFAULTS);

  const setParams = useCallback((patch: Partial<SearchParams>) => {
    setParamsState((prev) => ({ ...prev, ...patch }));
  }, []);

  const replaceParams = useCallback((next: SearchParams) => setParamsState(next), []);

  const reset = useCallback(() => setParamsState(DEFAULTS), []);

  const activeFilterCount = useMemo(() => {
    let n = 0;
    if (params.checkIn && params.checkOut) n++;
    if (params.guests && params.guests > 1) n++;
    if (params.minPrice != null || params.maxPrice != null) n++;
    if (params.types?.length) n++;
    if (params.amenities?.length) n++;
    if (params.minRating) n++;
    if (params.instantBook) n++;
    if (params.freeCancellation) n++;
    if (params.sort && params.sort !== 'recommended') n++;
    return n;
  }, [params]);

  const value = useMemo(
    () => ({ params, setParams, replaceParams, reset, activeFilterCount }),
    [params, setParams, replaceParams, reset, activeFilterCount],
  );

  return <SearchContext.Provider value={value}>{children}</SearchContext.Provider>;
}

export const QUICK_DATES = [
  { id: 'weekend', label: 'This weekend', get: () => {
    const today = todayISO();
    const day = new Date().getDay();
    const toSat = (6 - day + 7) % 7 || 7;
    return { checkIn: addDays(today, toSat), checkOut: addDays(today, toSat + 2) };
  } },
  { id: 'nextweek', label: 'Next week', get: () => ({ checkIn: addDays(todayISO(), 7), checkOut: addDays(todayISO(), 10) }) },
  { id: 'month', label: 'Next month', get: () => ({ checkIn: addDays(todayISO(), 30), checkOut: addDays(todayISO(), 33) }) },
];