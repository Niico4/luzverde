import 'server-only';

import { endOfMonth, startOfMonth } from '@/lib/dates';
import { readResult } from '@/lib/supabase/read-result';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { ensureFreshFinancialState } from '@/modules/finance/maintenance';
import { computeFinanceMetrics } from '@/modules/finance/metrics';
import { financeSnapshotSchema } from '@/modules/finance/read-contracts';
import { mapFinanceRows } from '@/modules/finance/snapshot-rows';

export async function getObligationsSnapshot() {
  const maintenanceStatus = await ensureFreshFinancialState();

  const supabase = await createSupabaseServerClient();

  const result = await supabase.rpc('get_finance_snapshot');

  const snapshot = financeSnapshotSchema.parse(
    readResult(result, 'cargar los datos financieros'),
  );

  const rows = mapFinanceRows(snapshot);

  const monthStart = startOfMonth(rows.today);
  const monthEnd = endOfMonth(rows.today);

  return {
    ...rows,
    maintenanceStatus,
    monthStart,
    monthEnd,
    metrics: computeFinanceMetrics({
      ...rows,
      monthStart,
      monthEnd,
    }),
  };
}
