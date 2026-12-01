/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_FEATURE_CCTV?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
