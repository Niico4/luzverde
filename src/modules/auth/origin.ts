import { getServerEnv } from '@/config/server-env';
import 'server-only';

export function getOrigin(): string {
  const { APP_URL: configuredUrl } = getServerEnv();

  if (!configuredUrl) {
    throw new Error('APP_URL no está configurada.');
  }

  const url = new URL(configuredUrl);

  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash ||
    (process.env.NODE_ENV === 'production' && url.protocol !== 'https:')
  ) {
    throw new Error('APP_URL no es válida.');
  }

  return url.origin;
}
