interface ImportMetaEnv {
  readonly VITE_GOOGLE_ANALYTICS_MEASUREMENT_ID: string;
  readonly VITE_POLICY_SHARDS_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
