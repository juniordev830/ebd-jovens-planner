import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';

export function useLocalState<T>(
  key: string, fallback: T, decode: (raw: string) => T,
): [T, Dispatch<SetStateAction<T>>, string, boolean, () => void] {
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
  const [error, setError] = useState(initial.error);
  const [blocked, setBlocked] = useState(Boolean(initial.error));
  useEffect(() => {
    if (blocked || conflict.current) return;
    if (lastSaved.current.key === key && Object.is(lastSaved.current.value, state)) return;
    try {
      // Do not overwrite a snapshot changed since this tab last read or saved it.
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
    }
  }, [key, state, blocked]);
  return [state, setState, error, blocked, () => setBlocked(false)];
}
