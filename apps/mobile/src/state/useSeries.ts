import { useCallback, useEffect, useState } from 'react';
import type { Series } from '@/data/types';
import * as api from '@/services/api';

/**
 * A series by id. Uses the cached catalog when it has it; otherwise (e.g. a series the admin
 * published after the app started) reloads the catalog from the server first.
 */
export function useSeries(id: string | undefined) {
  const [series, setSeries] = useState<Series | undefined>(() => (id ? api.getSeriesSync(id) : undefined));
  const [status, setStatus] = useState<'ready' | 'loading' | 'missing' | 'error'>(() =>
    !id ? 'missing' : api.getSeriesSync(id) ? 'ready' : 'loading',
  );

  const load = useCallback(() => {
    if (!id) return;
    const cached = api.getSeriesSync(id);
    if (cached) {
      setSeries(cached);
      setStatus('ready');
      return;
    }
    setStatus('loading');
    api.getSeriesList().then(
      () => {
        const s = api.getSeriesSync(id);
        setSeries(s);
        setStatus(s ? 'ready' : 'missing');
      },
      () => setStatus('error'),
    );
  }, [id]);

  useEffect(load, [load]);
  return { series, status, retry: load };
}
