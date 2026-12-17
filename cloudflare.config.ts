import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from './worker/index.ts' with { type: 'cf-worker' };

export default defineConfig({
  accountId: '8b1c528c3e03cdcf2760ae503516d517',
  worker: {
    name: 'mirage-short-drama',
    entrypoint,
    compatibilityDate: '2026-12-17',
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*'],
    },
    env: {
      DB: bindings.d1({
        id: 'efce8ada-9520-48a9-9187-6e677bd2d589',
        name: 'mirage-drama-db',
      }),
      MAX_DEVICES_PER_USER: bindings.text('2'),
      ADMIN_PIN: bindings.secret(),
    },
  },
});
