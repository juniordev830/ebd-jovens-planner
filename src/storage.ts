import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';

const noLockError = 'Este navegador não oferece Web Locks. As lições existentes serão preservadas e as alterações ficam só nesta sessão. Baixe um backup antes de recarregar.';

export function useLocalState<T>(
  key: string, fallback: T, decode: (raw: string) => T,
): [T, Dispatch<SetStateAction<T>>, string, boolean, () => void, boolean] {
  const [initial] = useState(() => {
    let raw: string | null | undefined;
    try {
      raw = localStorage.getItem(key);
      return { value: raw === null ? fallback : decode(raw), error: '', raw };
    } catch {
      return {
        value: fallback,
        raw,
        error: 'Não foi possível abrir as lições locais. Os dados originais serão preservados e as alterações desta sessão ficarão na memória.',
      };
    }
  });
  const [state, setState] = useState(initial.value);
  const lastSaved = useRef({ key, value: initial.value, raw: initial.raw });
  const conflict = useRef(false);
  const [error, setError] = useState(initial.error || (!navigator.locks ? noLockError : ''));
  const [blocked, setBlocked] = useState(Boolean(initial.error));
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (blocked || conflict.current) {
      setSaving(false);
      return;
    }
    // A localStorage read/compare/write is not atomic without an exclusive lock.
    if (!navigator.locks) {
      setSaving(false);
      setError(noLockError);
      return;
    }
    if (lastSaved.current.key === key && Object.is(lastSaved.current.value, state)) {
      setSaving(false);
      return;
    }
    const cancellation = new AbortController();
    const persist = () => {
      if (cancellation.signal.aborted) return;
      try {
        // Compare and write inside the same exclusive lock.
        if (lastSaved.current.key !== key || localStorage.getItem(key) !== lastSaved.current.raw) {
          conflict.current = true;
          setError('Os dados foram alterados em outra aba. As alterações desta aba ficam só nesta sessão. Baixe um backup antes de recarregar.');
          return;
        }
        const raw = JSON.stringify(state);
        localStorage.setItem(key, raw);
        lastSaved.current = { key, value: state, raw };
        setError('');
      } catch {
        setError('O navegador impediu o armazenamento. As alterações podem se perder ao fechar a página.');
      } finally {
        setSaving(false);
      }
    };
    setSaving(true);
    // A new state cancels an obsolete request while it waits for another tab.
    // Never overwrite outside the lock if the browser rejects the request.
    void navigator.locks.request('ebd-jovens-planner:storage:' + key,
      { mode: 'exclusive', signal: cancellation.signal }, persist)
      .catch(() => {
        if (!cancellation.signal.aborted) {
          setSaving(false);
          setError('O navegador impediu o armazenamento. As alterações podem se perder ao fechar a página.');
        }
      });
    return () => cancellation.abort();
  }, [key, state, blocked]);
  return [state, setState, error, blocked, () => setBlocked(false), saving];
}
