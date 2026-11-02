/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Optional absolute API URL; defaults to the same-origin `/api` proxy. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
