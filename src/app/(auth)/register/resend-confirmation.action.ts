'use server';

import {
  type ActionState,
  actionError,
  actionSuccess,
} from '@/lib/action-state';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getOrigin } from '@/modules/auth/origin';
import { emailSchema } from '@/modules/auth/schema';

export const resendConfirmationAction = async (
  input: unknown,
): Promise<ActionState> => {
  const parsed = emailSchema.safeParse(input);

  if (!parsed.success) {
    return actionError('Ingresa un correo electrónico válido.');
  }

  const origin = getOrigin();
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: parsed.data,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
    },
  });

  if (!error) {
    return actionSuccess();
  }

  if (
    error.status === 429 ||
    error.code === 'over_email_send_rate_limit' ||
    error.code === 'over_request_rate_limit'
  ) {
    return actionError('Espera un momento antes de solicitar otro correo.');
  }

  if (error.status === 0) {
    return actionError(
      'No pudimos conectar con LuzVerde. Inténtalo nuevamente.',
    );
  }

  switch (error.code) {
    case 'email_address_invalid':
      return actionError('Ingresa un correo electrónico válido.');

    case 'email_provider_disabled':
      return actionError(
        'La confirmación por correo no está disponible en este momento.',
      );

    case 'email_address_not_authorized':
      return actionError(
        'No pudimos procesar la solicitud. Inténtalo más tarde.',
      );

    default:
      console.error('[resendConfirmationAction]', {
        name: error.name,
        code: error.code,
        status: error.status,
      });

      return actionError(
        'No pudimos completar la solicitud. Inténtalo nuevamente.',
      );
  }
};
