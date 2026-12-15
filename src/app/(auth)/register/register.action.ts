'use server';

import {
  type ActionState,
  actionError,
  actionSuccess,
  fieldErrorsFrom,
} from '@/lib/action-state';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { clearLogoutNotice } from '@/modules/auth/logout-notice';
import { getOrigin } from '@/modules/auth/origin';
import { scheduleWelcomeEmail } from '@/modules/emails/welcome.service';
import { acceptanceSchema } from '@/modules/legal/acceptance';

import { registerSchema } from './register.schema';

type RegisterActionState = ActionState & {
  next?: 'dashboard' | 'confirm-email';
};

const EMAIL_REGISTRATION_UNAVAILABLE =
  'No puedes registrarte con este correo. Intenta iniciar sesión o utiliza otro.';

export const registerAction = async (
  input: unknown,
  legalInput: unknown,
): Promise<RegisterActionState> => {
  const legal = acceptanceSchema.safeParse(legalInput);
  if (!legal.success)
    return actionError('Confirma tu edad, los términos y la autorización.');
  const parsed = registerSchema.safeParse(input);

  if (!parsed.success) {
    return actionError(
      'Revisa los datos del formulario.',
      fieldErrorsFrom(parsed.error),
    );
  }

  const origin = getOrigin();
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/dashboard`,
      data: {
        legal: legal.data,
        first_name: parsed.data.firstName,
        last_name: parsed.data.lastName,
      },
    },
  });

  if (error) {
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
      case 'user_already_exists':
      case 'email_exists':
        return actionError(EMAIL_REGISTRATION_UNAVAILABLE);

      case 'weak_password':
        return actionError('Elige una contraseña más segura.');

      case 'email_address_invalid':
        return actionError(
          'Intenta utilizar otra dirección de correo electrónico.',
        );

      case 'signup_disabled':
      case 'email_provider_disabled':
        return actionError('El registro no está disponible en este momento.');

      case 'email_address_not_authorized':
        return actionError(
          'No pudimos procesar el correo de confirmación. Inténtalo más tarde.',
        );

      default:
        console.error('[registerAction]', {
          name: error.name,
          code: error.code,
          status: error.status,
        });

        return actionError(
          'No pudimos completar el registro. Inténtalo nuevamente.',
        );
    }
  }

  if (data.user?.identities?.length === 0) {
    return actionError(EMAIL_REGISTRATION_UNAVAILABLE);
  }

  if (data.session) {
    await clearLogoutNotice();
    if (data.user?.email_confirmed_at) scheduleWelcomeEmail(data.user.id);
  }

  return {
    ...actionSuccess(),
    next: data.session ? 'dashboard' : 'confirm-email',
  };
};
