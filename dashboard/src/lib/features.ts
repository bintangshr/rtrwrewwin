import type { PermissionKey } from "@/lib/types";

/** CCTV: UI Pusat Komando selalu tersedia untuk demo; stream live tetap menunggu BE. */
export const FEATURES = {
  cctv: import.meta.env.VITE_FEATURE_CCTV !== "false",
};

export const isPermissionShown = (key: PermissionKey) => FEATURES.cctv || key !== "cctv.view_rt";
