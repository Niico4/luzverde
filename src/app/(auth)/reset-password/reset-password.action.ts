'use server';

import {
  type ActionState,
  actionError,
  actionSuccess,
  fieldErrorsFrom,
} from '@/lib/action-state';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { AUTH_UNAVAILABLE_MESSAGE } from '@/modules/auth/identity';
import {
  checkRecoverySession,
  clearRecoverySession,
} from '@/modules/auth/recovery-session';

import { resetPasswordSchema } from './reset-password.schema';

export const resetPasswordAction = async (
  input: unknown,
): Promise<ActionState> => {
  const parsed = resetPasswordSchema.safeParse(input);

  if (!parsed.success) {
    return actionError(
      'Revisa los datos del formulario.',
      fieldErrorsFrom(parsed.error),
    );
  }

  const supabase = await createSupabaseServerClient();

  const recovery = await checkRecoverySession(supabase);

  if (recovery === 'unavailable') return actionError(AUTH_UNAVAILABLE_MESSAGE);

  if (recovery !== 'valid') {
    return actionError(
      'Tu solicitud de recuperación no es válida o ha expirado. Solicita un nuevo enlace.',
    );
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    if (error.status === 429 || error.code === 'over_request_rate_limit') {
      return actionError(
        'Has realizado demasiados intentos. Inténtalo en unos minutos.',
      );
    }

    if (error.status === 0) {
      return actionError(
        'No pudimos conectar con LuzVerde. Inténtalo nuevamente.',
      );
    }

    if (error.name === 'AuthSessionMissingError') {
      return actionError(
        'Tu sesión ha expirado. Solicita un nuevo enlace de recuperación.',
      );
    }

    switch (error.code) {
      case 'same_password':
        return actionError('Elige una contraseña diferente a la anterior.');

      case 'weak_password':
        return actionError('Elige una contraseña más segura.');

      case 'session_expired':
      case 'session_not_found':
      case 'refresh_token_not_found':
      case 'bad_jwt':
        return actionError(
          'Tu sesión ha expirado. Solicita un nuevo enlace de recuperación.',
        );

      case 'reauthentication_needed':
        return actionError(
          'Necesitamos verificar tu identidad nuevamente. Solicita otro enlace de recuperación.',
        );

      default:
        console.error('[resetPasswordAction]', {
          name: error.name,
          code: error.code,
          status: error.status,
        });

        return actionError(
          'No pudimos actualizar tu contraseña. Inténtalo nuevamente.',
        );
    }
  }

  await clearRecoverySession();
  return actionSuccess();
};
