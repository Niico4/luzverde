import { isValidISODate } from '@/lib/dates';
import { DataAuthorizationError } from '@/lib/supabase/authorization-error';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  AUTH_UNAVAILABLE_MESSAGE,
  AuthUnavailableError,
  verifyIdentity,
} from '@/modules/auth/identity';
import { getSessionUser } from '@/modules/auth/session';
import { getAgendaMonday } from '@/modules/finance/agenda-contracts';
import { getAgendaWeek } from '@/modules/finance/queries';

const headers = {
  'Cache-Control': 'private, no-store',
};

function invalidSessionResponse() {
  return Response.json(
    {
      code: 'SESSION_INVALID',
      error: 'Sesión no válida.',
    },
    { status: 401, headers },
  );
}

async function isSessionInvalid(): Promise<boolean> {
  try {
    const supabase = await createSupabaseServerClient();

    const identity = await verifyIdentity(() => supabase.auth.getUser());

    return identity.status === 'unauthenticated';
  } catch {
    // An unavailable verification does not establish that the session ended.
    return false;
  }
}

export async function GET(request: Request) {
  const week = new URL(request.url).searchParams.get('week');

  try {
    const user = await getSessionUser();

    if (!user) {
      return invalidSessionResponse();
    }

    if (
      !week ||
      !isValidISODate(week) ||
      week < getAgendaMonday('1001-01-01') ||
      week > getAgendaMonday('9998-12-31') ||
      getAgendaMonday(week) !== week
    ) {
      return Response.json(
        { error: 'Semana no válida.' },
        { status: 400, headers },
      );
    }

    return Response.json(await getAgendaWeek(week), {
      headers,
    });
  } catch (error) {
    if (error instanceof DataAuthorizationError) {
      if (await isSessionInvalid()) {
        return invalidSessionResponse();
      }

      return Response.json(
        {
          code: 'DATA_AUTHORIZATION_REJECTED',
          error: 'No se pudo autorizar el acceso a los datos.',
        },
        { status: 401, headers },
      );
    }

    if (error instanceof AuthUnavailableError) {
      return Response.json(
        { error: AUTH_UNAVAILABLE_MESSAGE },
        { status: 503, headers },
      );
    }

    console.error('No se pudo cargar la agenda semanal.');

    return Response.json(
      { error: 'No se pudo cargar la agenda.' },
      { status: 500, headers },
    );
  }
}
