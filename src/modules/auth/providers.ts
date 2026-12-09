import { oauthProviderSchema } from './schema';

export function enabledProviders(config = process.env.OAUTH_PROVIDERS ?? '') {
  const enabled = config.split(',').map((name) => name.trim().toLowerCase());

  return oauthProviderSchema.options.filter((provider) =>
    enabled.includes(provider),
  );
}
