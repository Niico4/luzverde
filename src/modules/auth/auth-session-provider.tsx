'use client';

import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useRef,
  useState,
  useTransition,
} from 'react';

import { signOutAction } from './actions';

type SignOutDestination = '/login' | '/login?logout=unconfirmed';

type AuthenticatedExit =
  | { kind: 'sign-out'; destination: SignOutDestination }
  | { kind: 'unconfirmed-sign-out' }
  | { kind: 'invalid-session' };

interface AuthSessionProviderProps {
  children: ReactNode;
}

const AuthSessionContext = createContext<{
  pending: boolean;
  signOut: () => void;
  invalidateSession: () => void;
} | null>(null);

export const AuthSessionProvider = ({ children }: AuthSessionProviderProps) => {
  const inFlight = useRef(false);
  const sessionInvalidated = useRef(false);
  const [pending, startTransition] = useTransition();

  const [exit, setExit] = useState<AuthenticatedExit | null>(null);

  const invalidateSession = useCallback(() => {
    if (sessionInvalidated.current) return;

    sessionInvalidated.current = true;

    // This must be an urgent update: private content cannot stay visible while
    // the replacement navigation is pending or fails.
    setExit((current) =>
      current?.kind === 'invalid-session'
        ? current
        : { kind: 'invalid-session' },
    );

    try {
      window.location.replace('/login');
    } catch {
      // The blocked state provides a native link if navigation fails.
    }
  }, []);

  const signOut = () => {
    if (inFlight.current || sessionInvalidated.current) return;

    inFlight.current = true;

    startTransition(async () => {
      const blockUnconfirmedExit = () => {
        setExit((current) => current ?? { kind: 'unconfirmed-sign-out' });
      };

      try {
        const result = await signOutAction();

        // A later invalid-session determination must win over this response.
        if (sessionInvalidated.current) return;

        if (result.local !== 'absent') {
          blockUnconfirmedExit();
          return;
        }

        const destination: SignOutDestination =
          result.remote === 'confirmed'
            ? '/login'
            : '/login?logout=unconfirmed';

        setExit((current) => current ?? { kind: 'sign-out', destination });
        try {
          window.location.replace(destination);
        } catch {
          // The blocked state retains the native link to the same destination.
        }
      } catch {
        if (!sessionInvalidated.current) blockUnconfirmedExit();
      }
    });
  };

  if (exit) {
    if (exit.kind === 'unconfirmed-sign-out') {
      return (
        <main className="flex min-h-dvh items-center justify-center bg-background px-6">
          <div className="w-full max-w-sm space-y-3 text-center">
            <h1 className="typography--h4 text-foreground">
              No pudimos confirmar el cierre de sesión.
            </h1>
            <p className="typography--body-sm text-muted">
              Vuelve a verificar tu sesión antes de continuar.
            </p>
            <a
              href="/login"
              className="typography--body-sm inline-block font-medium text-accent underline underline-offset-4"
            >
              Verificar sesión
            </a>
          </div>
        </main>
      );
    }

    const invalidSession = exit.kind === 'invalid-session';
    const destination = invalidSession ? '/login' : exit.destination;

    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-6">
        <div className="w-full max-w-sm space-y-3 text-center">
          <h1 className="typography--h4 text-foreground">
            {invalidSession
              ? 'Tu sesión ya no es válida'
              : 'Saliendo de tu cuenta'}
          </h1>

          <p className="typography--body-sm text-muted">
            {invalidSession
              ? 'Inicia sesión de nuevo para continuar.'
              : exit.destination === '/login?logout=unconfirmed'
                ? 'No pudimos confirmar que tu sesión anterior se haya invalidado en el servidor.'
                : 'Tu sesión se ha cerrado.'}
          </p>

          <p className="typography--body-sm text-muted">
            Si no se abre el inicio de sesión, continúa desde aquí.
          </p>

          <a
            href={destination}
            className="typography--body-sm inline-block font-medium text-accent underline underline-offset-4"
          >
            Ir al inicio de sesión
          </a>
        </div>
      </main>
    );
  }

  return (
    <AuthSessionContext value={{ pending, signOut, invalidateSession }}>
      {children}
    </AuthSessionContext>
  );
};

export function useSignOut() {
  const context = use(AuthSessionContext);

  if (!context) {
    throw new Error('useSignOut requires AuthSessionProvider');
  }

  return context;
}
