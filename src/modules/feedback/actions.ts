'use server';

import {
  type ActionState,
  actionError,
  actionSuccess,
  fieldErrorsFrom,
} from '@/lib/action-state';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import { submitFeedbackSchema } from './schema';

export async function submitFeedbackAction(
  input: unknown,
): Promise<ActionState> {
  const parsed = submitFeedbackSchema.safeParse(input);

  if (!parsed.success) {
    return actionError(
      'Revisa la información del comentario.',
      fieldErrorsFrom(parsed.error),
    );
  }

  const data = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.rpc('submit_feedback', {
    p_request_id: data.requestId,
    p_type: data.type,
    p_description: data.description,
    p_area: data.area,
  });

  if (error) {
    switch (error.message) {
      case 'FEEDBACK_RATE_LIMIT_EXCEEDED':
        return actionError(
          'Has enviado varios comentarios recientemente. Inténtalo más tarde.',
        );

      case 'INVALID_FEEDBACK':
        return actionError('El comentario no es válido.');

      case 'FEEDBACK_REQUEST_CONFLICT':
        return actionError('No pudimos procesar esta solicitud.');

      default:
        return actionError(
          'No pudimos enviar tu comentario. Inténtalo nuevamente.',
        );
    }
  }

  return actionSuccess('Tu comentario nos ayuda a seguir mejorando LuzVerde.');
}
