import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthSessionProvider, useSignOut } from '../auth-session-provider';

const harness = vi.hoisted(() => ({
  action: vi.fn(),
  refs: [] as { current: unknown }[],
  refIndex: 0,
  states: [] as unknown[],
  setters: [] as ((value: unknown) => void)[],
  stateIndex: 0,
  transition: undefined as Promise<void> | undefined,
}));

vi.mock('../actions', () => ({ signOutAction: harness.action }));
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useRef: (initial: unknown) => {
    const index = harness.refIndex++;

    harness.refs[index] ??= { current: initial };

    return harness.refs[index];
  },
  useState: (initial: unknown) => {
    const index = harness.stateIndex++;

    if (!(index in harness.states)) {
      harness.states[index] = initial;
      harness.setters[index] = (value: unknown) => {
        harness.states[index] =
          typeof value === 'function'
            ? (value as (current: unknown) => unknown)(harness.states[index])
            : value;
      };
    }

    return [harness.states[index], harness.setters[index]];
  },
  useTransition: () => [
    false,
    (callback: () => Promise<void>) => {
      harness.transition = callback();
    },
  ],
  useCallback: (callback: () => void) => callback,
}));

let start: (() => void) | undefined;
let invalidateSession: (() => void) | undefined;

function PrivateContent() {
  const signOutContext = useSignOut();

  start = signOutContext.signOut;
  invalidateSession = signOutContext.invalidateSession;

  return <h1>Contenido autenticado</h1>;
}

function render(): {
  html: string;
  start: (() => void) | undefined;
  invalidateSession: (() => void) | undefined;
} {
  start = undefined;
  invalidateSession = undefined;
  harness.refIndex = 0;
  harness.stateIndex = 0;

  const html = renderToStaticMarkup(
    <AuthSessionProvider>
      <PrivateContent />
    </AuthSessionProvider>,
  );

  return { html, start, invalidateSession };
}

describe('AuthSessionProvider navigation recovery', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    harness.refs = [];
    harness.states = [];
    harness.setters = [];
    harness.transition = undefined;
  });
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['confirmed', '/login', false],
    ['confirmed', '/login', true],
    ['unconfirmed', '/login?logout=unconfirmed', false],
    ['unconfirmed', '/login?logout=unconfirmed', true],
  ])(
    'keeps a native recovery link for %s logout at %s (replace throws: %s)',
    async (remote, destination, throws) => {
      harness.action.mockResolvedValue({ local: 'absent', remote });
      const replace = vi.fn(() => {
        if (throws) throw new Error('Navigation denied');
      });
      vi.stubGlobal('window', { location: { replace } });

      const { html, start } = render();
      expect(html).toContain('Contenido autenticado');
      if (!start) throw new Error('Missing logout consumer');
      start();
      await harness.transition;
      start();

      expect(replace).toHaveBeenCalledExactlyOnceWith(destination);
      expect(harness.action).toHaveBeenCalledTimes(1);
      const recovery = render().html;
      expect(recovery).not.toContain('Contenido autenticado');
      expect(recovery).toContain(`<a href="${destination}"`);
      expect(recovery).toContain(
        remote === 'confirmed'
          ? 'Tu sesión se ha cerrado.'
          : 'No pudimos confirmar que tu sesión anterior se haya invalidado en el servidor.',
      );
    },
  );

  it('withdraws all private content for a confirmed invalid session without signing out', () => {
    const replace = vi.fn();
    vi.stubGlobal('window', { location: { replace } });

    const { html, invalidateSession } = render();
    expect(html).toContain('Contenido autenticado');
    if (!invalidateSession) throw new Error('Missing session invalidation');

    invalidateSession();
    invalidateSession();

    const blocked = render().html;
    expect(blocked).not.toContain('Contenido autenticado');
    expect(blocked).toContain('Tu sesión ya no es válida');
    expect(blocked).toContain('Inicia sesión de nuevo para continuar.');
    expect(blocked).toContain('<a href="/login"');
    expect(blocked).not.toContain('Saliendo de tu cuenta');
    expect(blocked).not.toContain('Tu sesión se ha cerrado.');
    expect(replace).toHaveBeenCalledExactlyOnceWith('/login');
    expect(harness.action).not.toHaveBeenCalled();
  });

  it('keeps an invalid-session recovery link when navigation is denied', () => {
    vi.stubGlobal('window', {
      location: {
        replace: () => {
          throw new Error('Navigation denied');
        },
      },
    });

    const { invalidateSession } = render();
    invalidateSession?.();

    const blocked = render().html;
    expect(blocked).toContain('Tu sesión ya no es válida');
    expect(blocked).toContain('<a href="/login"');
  });

  it('a pending logout cannot restore private content or replace the invalid-session notice', async () => {
    let resolveAction:
      | ((value: { local: 'absent'; remote: 'confirmed' }) => void)
      | undefined;
    harness.action.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveAction = resolve;
        }),
    );
    const replace = vi.fn();
    vi.stubGlobal('window', { location: { replace } });

    const { start, invalidateSession } = render();
    if (!start || !invalidateSession)
      throw new Error('Missing provider operations');

    start();
    invalidateSession();
    resolveAction?.({ local: 'absent', remote: 'confirmed' });
    await harness.transition;

    const blocked = render().html;
    expect(blocked).not.toContain('Contenido autenticado');
    expect(blocked).toContain('Tu sesión ya no es válida');
    expect(blocked).not.toContain('Saliendo de tu cuenta');
    expect(blocked).not.toContain('Tu sesión se ha cerrado.');
    expect(replace).toHaveBeenCalledExactlyOnceWith('/login');
  });

  it('keeps the invalid-session notice if a pending logout rejects', async () => {
    let rejectAction: ((error: Error) => void) | undefined;
    harness.action.mockImplementation(
      () =>
        new Promise((_, reject) => {
          rejectAction = reject;
        }),
    );
    const replace = vi.fn();
    vi.stubGlobal('window', { location: { replace } });

    const { start, invalidateSession } = render();
    if (!start || !invalidateSession)
      throw new Error('Missing provider operations');

    start();
    invalidateSession();
    rejectAction?.(new Error('Action failed'));
    await harness.transition;

    const blocked = render().html;
    expect(blocked).toContain('Tu sesión ya no es válida');
    expect(blocked).not.toContain('Contenido autenticado');
    expect(blocked).not.toContain('Verificar sesión');
    expect(replace).toHaveBeenCalledExactlyOnceWith('/login');
  });

  it('does not start a logout after the session was invalidated', () => {
    vi.stubGlobal('window', { location: { replace: vi.fn() } });

    const { start, invalidateSession } = render();
    if (!start || !invalidateSession)
      throw new Error('Missing provider operations');

    invalidateSession();
    start();

    expect(harness.action).not.toHaveBeenCalled();
    expect(harness.transition).toBeUndefined();
  });

  it.each([
    ['unknown credentials', { local: 'unknown', remote: 'unconfirmed' }],
    [
      'revoked with local credentials',
      { local: 'present', remote: 'confirmed' },
    ],
    ['an exception after local removal', null],
  ])(
    'withdraws private content for %s until full navigation',
    async (_, result) => {
      if (result) harness.action.mockResolvedValue(result);
      else harness.action.mockRejectedValue(new Error('Response unavailable'));
      const replace = vi.fn();
      vi.stubGlobal('window', { location: { replace } });

      render().start?.();
      await harness.transition;

      const { html } = render();
      expect(html).not.toContain('Contenido autenticado');
      expect(html).not.toContain('Tu sesión ya no es válida');
      expect(html).toContain('No pudimos confirmar el cierre de sesión.');
      expect(html).toContain('<a href="/login"');
      expect(replace).not.toHaveBeenCalled();
    },
  );
});
