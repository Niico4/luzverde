import { IconLoader2 } from '@tabler/icons-react';

export const ResultsUpdating = ({
  pending,
  spinner = true,
  label = 'Actualizando…',
}: {
  pending: boolean;
  spinner?: boolean;
  label?: string;
}) => {
  return (
    <span
      className="inline-flex min-w-0 items-center gap-1.5 text-muted"
      role={pending ? 'status' : undefined}
    >
      {pending && (
        <>
          {spinner && (
            <IconLoader2
              size={15}
              strokeWidth={1.75}
              className="motion-safe:animate-spin"
              aria-hidden="true"
            />
          )}
          <span className="typography--body-xs">{label}</span>
        </>
      )}
    </span>
  );
};
