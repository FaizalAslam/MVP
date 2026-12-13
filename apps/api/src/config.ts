import { isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const projectRoot = fileURLToPath(new URL('../../../', import.meta.url));

export function getConfig(env: NodeJS.ProcessEnv = process.env) {
  const render = env.RENDER === 'true' || !!env.RENDER_EXTERNAL_URL;
  const port = Number(render ? env.PORT || 10000 : env.API_PORT ?? 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid server port');
  const origin = env.APP_ORIGIN || env.RENDER_EXTERNAL_URL;
  const databasePath = env.DATABASE_PATH ?? 'data/uc-demo.sqlite';
  return {
    host: render ? '0.0.0.0' : env.API_HOST ?? '127.0.0.1',
    port,
    databasePath: databasePath === ':memory:' || isAbsolute(databasePath)
      ? databasePath : resolve(projectRoot, databasePath),
    webDistPath: resolve(projectRoot, 'apps/web/dist'),
    demoMode: !render && env.DEMO_MODE === 'true',
    demoOperatorKey: env.DEMO_OPERATOR_KEY ?? 'LocalOperator!2026',
    seedDemoData: env.SEED_DEMO_DATA !== 'false',
    demoPasswords: {
      customer: env.DEMO_CUSTOMER_PASSWORD ?? 'CustomerDemo!2026',
      professional: env.DEMO_PROVIDER_PASSWORD ?? 'ProviderDemo!2026',
    },
    secureCookies: render || env.SESSION_COOKIE_SECURE === 'true',
    allowedOrigins: origin ? [new URL(origin).origin] : [
      `http://127.0.0.1:${port}`, `http://localhost:${port}`,
      `http://127.0.0.1:${env.WEB_PORT ?? 5173}`, `http://localhost:${env.WEB_PORT ?? 5173}`,
    ],
  };
}
