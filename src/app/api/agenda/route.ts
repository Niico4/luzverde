import { isValidISODate } from '@/lib/dates';
import { getSessionUser } from '@/modules/auth/session';
import { getAgendaMonday } from '@/modules/finance/agenda-contracts';
import { getAgendaWeek } from '@/modules/finance/queries';

const headers = {
  'Cache-Control': 'private, no-store',
};

export async function GET(request: Request) {
  const week = new URL(request.url).searchParams.get('week');

  try {
    const user = await getSessionUser();

    if (!user) {
      return Response.json(
        { error: 'Sesión no válida.' },
        { status: 401, headers },
      );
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
  } catch {
    console.error('No se pudo cargar la agenda semanal.');

    return Response.json(
      { error: 'No se pudo cargar la agenda.' },
      { status: 500, headers },
    );
  }
}
