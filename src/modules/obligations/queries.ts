import 'server-only';

import { readResult } from '@/lib/supabase/read-result';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { ensureFreshFinancialState } from '@/modules/finance/maintenance';
import { computeObligationMetrics } from '@/modules/finance/metrics';

import type { ObligationsListParams } from './list-filters';
import {
  obligationsListSnapshotSchema,
  obligationsSnapshotSchema,
} from './read-contracts';

export async function getObligationsListSnapshot(
  params: ObligationsListParams,
) {
  const maintenanceStatus = await ensureFreshFinancialState();
  const supabase = await createSupabaseServerClient();
  const result = await supabase.rpc('get_obligations_list_snapshot', {
    p_view: params.view,
    p_status: params.status,
    p_direction: params.direction,
    p_sort: params.sort,
    p_search: params.search,
    p_page: params.page,
    p_page_size: 25,
  });
  return {
    ...obligationsListSnapshotSchema.parse(
      readResult(result, 'cargar las obligaciones'),
    ),
    maintenanceStatus,
  };
}

export async function getObligationsSnapshot() {
  const maintenanceStatus = await ensureFreshFinancialState();

  const supabase = await createSupabaseServerClient();

  const result = await supabase.rpc('get_obligations_snapshot');

  const { today, categories, credits, accounts, installments } =
    obligationsSnapshotSchema.parse(
      readResult(result, 'cargar los datos financieros'),
    );

  const categoriesById = new Map(
    categories.map((category) => [category.id, category]),
  );
  const rows = {
    today,
    installments,
    credits: credits.map((credit) => ({
      ...credit,
      category: categoriesById.get(credit.category_id ?? '') ?? null,
    })),
    accounts: accounts.map((account) => ({
      ...account,
      category: categoriesById.get(account.category_id ?? '') ?? null,
    })),
  };

  const {
    payablePending,
    receivablePending,
    overdueAmount,
    overdueReceivable,
    upcomingObligations,
  } = computeObligationMetrics(rows);

  return {
    ...rows,
    maintenanceStatus,
    metrics: {
      payablePending,
      receivablePending,
      overdueAmount,
      overdueReceivable,
      upcomingObligations,
    },
  };
}
