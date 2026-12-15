import 'server-only';

import { unstable_rethrow } from 'next/navigation';
import { cache } from 'react';

import { measureServerOperation } from '@/lib/performance-request';
import { throwIfDataAuthorizationError } from '@/lib/supabase/authorization-error';
import { createSupabaseServerClient } from '@/lib/supabase/server';

import type { MaintenanceStatus } from './maintenance-contracts';

export const ensureFreshFinancialState = cache(
  async (): Promise<MaintenanceStatus> => {
    try {
      const supabase = await createSupabaseServerClient();

      const { error, status } = await measureServerOperation(
        'finance.maintenance',
        () => supabase.rpc('refresh_my_financial_state'),
      );

      throwIfDataAuthorizationError(error, status);

      if (error) {
        console.error(
          'No se pudo confirmar la actualización del estado financiero.',
          { code: error.code },
        );

        return 'unconfirmed';
      }

      return 'succeeded';
    } catch (error) {
      unstable_rethrow(error);
      throwIfDataAuthorizationError(error);

      console.error('Fallo inesperado durante el mantenimiento financiero.');

      return 'unconfirmed';
    }
  },
);
