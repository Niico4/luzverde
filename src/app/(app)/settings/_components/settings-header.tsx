import { Typography } from '@heroui/react';

export const SettingsHeader = () => {
  return (
    <header className="min-w-0 space-y-1">
      <Typography type="h1">Ajustes</Typography>

      <p className="typography--body-sm text-muted">
        Personaliza tu experiencia en LuzVerde.
      </p>
    </header>
  );
};
