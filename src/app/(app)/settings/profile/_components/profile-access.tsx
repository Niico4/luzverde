import { Card, Typography } from '@heroui/react';

import { ProviderButtons } from '@/modules/auth/oauth/provider-buttons';
import { enabledProviders } from '@/modules/auth/oauth/providers';

interface ProfileAccessProps {
  linked: readonly string[];
}

export const ProfileAccess = ({ linked }: ProfileAccessProps) => {
  const providers = enabledProviders();

  if (!providers.length) return null;

  return (
    <section aria-labelledby="profile-access" className="min-w-0 space-y-3">
      <Typography type="h2" id="profile-access">
        Métodos de acceso
      </Typography>

      <Card className="min-w-0">
        <Card.Content>
          <ProviderButtons providers={providers} linked={linked} />
        </Card.Content>
      </Card>
    </section>
  );
};
