import 'server-only';

import { getServerEnv } from '@/config/server-env';

import { oauthProviderSchema } from './oauth.schema';

export const enabledProviders = (
  config = getServerEnv().OAUTH_PROVIDERS ?? '',
) => {
  const enabled = config.split(',').map((name) => name.trim().toLowerCase());

  return oauthProviderSchema.options.filter((provider) =>
    enabled.includes(provider),
  );
};
