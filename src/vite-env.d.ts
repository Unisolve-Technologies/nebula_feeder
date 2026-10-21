/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Nebula API origin in production. Unset in dev: Vite proxies /api. */
  readonly VITE_NEBULA_API_URL?: string;
  /** Base URL of the backend. When unset, the in-memory mock source is used. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
