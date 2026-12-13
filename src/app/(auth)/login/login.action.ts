'use server';

import {
  type ActionState,
  actionError,
  actionSuccess,
  fieldErrorsFrom,
} from '@/lib/action-state';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { clearLogoutNotice } from '@/modules/auth/logout-notice';

import { loginSchema } from './login.schema';

export const loginAction = async (input: unknown): Promise<ActionState> => {
  const parsed = loginSchema.safeParse(input);

  if (!parsed.success) {
    return actionError(
      'Revisa los datos del formulario.',
      fieldErrorsFrom(parsed.error),
    );
  }

  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    if (error.status === 429) {
      return actionError(
        'Has realizado demasiados intentos. Inténtalo en unos minutos.',
      );
    }

    switch (error.code) {
      case 'invalid_credentials':
        return actionError('El correo o la contraseña no son correctos.');

      case 'email_not_confirmed':
        return actionError(
          'Confirma tu correo electrónico antes de iniciar sesión.',
        );
    }

    if (error.status === 0) {
      return actionError(
        'No pudimos conectar con LuzVerde. Inténtalo nuevamente.',
      );
    }

    return actionError('No pudimos iniciar sesión. Inténtalo nuevamente.');
  }

  await clearLogoutNotice();
  return actionSuccess();
};
