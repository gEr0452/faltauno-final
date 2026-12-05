import { useEffect, useState } from "react";

export function useDebounce<T>(valor: T, delay = 400): T {
  const [valorDebounced, setValorDebounced] = useState(valor);

  useEffect(() => {
    const timeout = setTimeout(() => setValorDebounced(valor), delay);
    return () => clearTimeout(timeout);
  }, [valor, delay]);

  return valorDebounced;
}