'use server';

import {
  type ActionState,
  actionError,
  actionSuccess,
  fieldErrorsFrom,
} from '@/lib/action-state';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getOrigin } from '@/modules/auth/origin';

import { forgotPasswordSchema } from './forgot-password.schema';

export const forgotPasswordAction = async (
  input: unknown,
): Promise<ActionState> => {
  const parsed = forgotPasswordSchema.safeParse(input);

  if (!parsed.success) {
    return actionError(
      'Revisa los datos del formulario.',
      fieldErrorsFrom(parsed.error),
    );
  }

  const origin = getOrigin();
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    {
      redirectTo: `${origin}/auth/callback?next=/reset-password`,
    },
  );

  if (!error) {
    return actionSuccess();
  }

  if (
    error.status === 429 ||
    error.code === 'over_email_send_rate_limit' ||
    error.code === 'over_request_rate_limit'
  ) {
    return actionError(
      'Has realizado demasiados intentos. Inténtalo en unos minutos.',
    );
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
        'La recuperación de contraseña no está disponible en este momento.',
      );

    case 'email_address_not_authorized':
      return actionError(
        'No pudimos procesar la solicitud. Inténtalo más tarde.',
      );

    default:
      return actionError(
        'No pudimos completar la solicitud. Inténtalo nuevamente.',
      );
  }
};
