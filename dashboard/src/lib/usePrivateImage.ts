import { useEffect, useState } from "react";
import { fetchImageUrl } from "./api";

/**
 * Gambar privat (TTD, cap, KTP, bukti) butuh token, jadi tidak bisa dipasang langsung di <img src>.
 * Hook ini mengambilnya lewat API dan membuat object URL.
 *
 * Penting: jangan `revokeObjectURL` sinkron di cleanup effect — React masih merender
 * `<img src={blob:...}>` sampai frame berikutnya, yang memicu `ERR_FILE_NOT_FOUND` di production.
 */
export function usePrivateImage(path: string | null, version: unknown = 0) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!path) {
      setUrl(null);
      setError(false);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;
    setError(false);
    setUrl(null);

    fetchImageUrl(path)
      .then((u) => {
        if (cancelled) {
          URL.revokeObjectURL(u);
          return;
        }
        objectUrl = u;
        setUrl(u);
      })
      .catch(() => {
        if (!cancelled) {
          setUrl(null);
          setError(true);
        }
      });

    return () => {
      cancelled = true;
      const toRevoke = objectUrl;
      objectUrl = null;
      // Kosongkan state dulu; revoke setelah browser melepaskan src.
      setUrl(null);
      if (toRevoke) {
        requestAnimationFrame(() => {
          setTimeout(() => URL.revokeObjectURL(toRevoke), 0);
        });
      }
    };
  }, [path, version]);

  return { url, error };
}
