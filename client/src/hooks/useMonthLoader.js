import { useCallback, useRef, useState } from 'react';

export function useMonthLoader(fetcher, initialData = null) {
  const requestIdRef = useRef(0);
  const [data, setData] = useState(initialData);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  const invalidate = useCallback(() => {
    requestIdRef.current += 1;
  }, []);

  const load = useCallback(
    async (monthToLoad) => {
      const requestId = requestIdRef.current + 1;
      requestIdRef.current = requestId;
      setStatus('loading');
      setError('');

      try {
        const result = await fetcher(monthToLoad);

        if (requestId !== requestIdRef.current) {
          return;
        }

        setData(result);
        setStatus('success');
      } catch (loadError) {
        if (requestId !== requestIdRef.current) {
          return;
        }

        setError(loadError.message);
        setStatus('error');
      }
    },
    [fetcher],
  );

  const reset = useCallback(() => {
    setData(initialData);
    setStatus('loading');
    setError('');
  }, [initialData]);

  const setSuccess = useCallback((value) => {
    setData(value);
    setStatus('success');
    setError('');
  }, []);

  return {
    data,
    status,
    error,
    load,
    reset,
    invalidate,
    setData,
    setSuccess,
  };
}
