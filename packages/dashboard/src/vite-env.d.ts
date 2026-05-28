/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CONTINUUM_PORT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
