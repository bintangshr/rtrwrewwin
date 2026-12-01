import { cn } from "@/lib/cn";

/** Logo resmi RW 08 Rewwin (aset lokal). */
export function RewwinLogo({
  className,
  alt = "Logo RW 08 Rewwin",
}: {
  className?: string;
  alt?: string;
}) {
  return (
    <img
      src="/rewwin-logo.png"
      alt={alt}
      className={cn("object-contain", className)}
      width={80}
      height={80}
      decoding="async"
    />
  );
}
