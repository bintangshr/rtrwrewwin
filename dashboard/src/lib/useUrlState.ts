import { useCallback } from "react";
import { useSearchParams } from "react-router";

/**
 * Nilai filter yang disimpan di query string, agar tombol kembali dan tautan yang dibagikan membuka tampilan yang sama.
 * Nilai di luar `allowed` (mis. URL diketik manual) dianggap `fallback`; nilai `fallback` tidak ditulis ke URL.
 */
export function useUrlState<T extends string>(key: string, fallback: T, allowed?: readonly T[]): [T, (value: T) => void] {
  const [params, setParams] = useSearchParams();
  const raw = params.get(key) as T | null;
  const value = raw !== null && (!allowed || allowed.includes(raw)) ? raw : fallback;
  const set = useCallback(
    (next: T) =>
      setParams(
        (prev) => {
          const p = new URLSearchParams(prev);
          if (next === fallback || next === "") p.delete(key);
          else p.set(key, next);
          return p;
        },
        { replace: true },
      ),
    [key, fallback, setParams],
  );
  return [value, set];
}
