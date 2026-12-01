import type { LetterDetail, LetterStatus } from "@/lib/types";
import type { Tone } from "@/components/ui/Badge";

export const STATUS_LABEL: Record<LetterStatus, string> = {
  WAIT_RT: "Menunggu TTD RT",
  WAIT_RW: "Menunggu TTD RW",
  REVISION_CITIZEN: "Revisi warga",
  SIGNED: "Ditandatangani",
  REJECTED: "Ditolak",
};

export const STATUS_TONE: Record<LetterStatus, Tone> = {
  WAIT_RT: "warm",
  WAIT_RW: "warm",
  REVISION_CITIZEN: "warm",
  SIGNED: "done",
  REJECTED: "out",
};

export const EVENT_LABEL: Record<LetterDetail["events"][number]["action"], string> = {
  SUBMIT: "Diajukan warga",
  RESUBMIT: "Diperbaiki & diajukan ulang",
  SIGN_RT: "Ditandatangani RT",
  SIGN_RW: "Ditandatangani RW",
  CHECK_RW: "Kelengkapan diperiksa RW",
  REVISE: "Dikembalikan untuk revisi",
  REJECT: "Ditolak",
};
