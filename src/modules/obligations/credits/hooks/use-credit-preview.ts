'use client';

import { useEffect, useMemo, useState } from 'react';
import type { z } from 'zod';

import { createSupabaseBrowserClient } from '@/lib/supabase/client';

import { creditTermsSchema } from '../schema';

type CreditTermsInput = z.input<typeof creditTermsSchema>;

interface CreditPreviewPlan {
  installmentAmount: string;
  total: string;
  interest: string | null;
}

export type CreditPreviewState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; plan: CreditPreviewPlan }
  | { status: 'error'; message: string };

interface PreviewResult {
  key: string;
  state: Extract<CreditPreviewState, { status: 'ready' | 'error' }>;
}

export const useCreditPreview = ({
  mode,
  principal,
  interestRate,
  rateType,
  knownInstallmentAmount,
  installmentCount,
  firstDueDate,
}: CreditTermsInput) => {
  const [result, setResult] = useState<PreviewResult | null>(null);
  const [attempt, setAttempt] = useState(0);

  const parsed = useMemo(
    () =>
      creditTermsSchema.safeParse({
        mode,
        principal,
        interestRate,
        rateType,
        knownInstallmentAmount,
        installmentCount,
        firstDueDate,
      }),
    [
      mode,
      principal,
      interestRate,
      rateType,
      knownInstallmentAmount,
      installmentCount,
      firstDueDate,
    ],
  );

  const key = JSON.stringify([parsed.success ? parsed.data : null, attempt]);

  useEffect(() => {
    if (!parsed.success) return;

    const terms = parsed.data;
    const controller = new AbortController();

    const handleError = () => {
      if (controller.signal.aborted) return;

      setResult({
        key,
        state: {
          status: 'error',
          message:
            'Revisa las condiciones del crédito o vuelve a intentar la simulación.',
        },
      });
    };

    const timeout = window.setTimeout(async () => {
      try {
        const { data, error } = await createSupabaseBrowserClient()
          .rpc('preview_credit_plan', {
            p_mode: terms.mode,
            p_known_installment_amount:
              terms.mode === 'KNOWN' ? terms.knownInstallmentAmount : null,
            p_principal: terms.mode === 'CALCULATED' ? terms.principal : null,
            p_rate_percent:
              terms.mode === 'CALCULATED' ? terms.interestRate : null,
            p_rate_type: terms.mode === 'CALCULATED' ? terms.rateType : null,
            p_installments: terms.installmentCount,
            p_first_due_date: terms.firstDueDate,
          })
          .abortSignal(controller.signal)
          .single();

        if (controller.signal.aborted) return;

        if (error || !data) {
          handleError();
          return;
        }

        setResult({
          key,
          state: {
            status: 'ready',
            plan: {
              installmentAmount: data.installment_amount,
              total: data.total,
              interest: data.interest,
            },
          },
        });
      } catch {
        handleError();
      }
    }, 250);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [key, parsed]);

  const state: CreditPreviewState = !parsed.success
    ? { status: 'idle' }
    : result?.key === key
      ? result.state
      : { status: 'loading' };

  return {
    state,
    retry: () => setAttempt((previous) => previous + 1),
  };
};
