import 'server-only';

import { z } from 'zod';

import type { LinearFeedbackConfig } from '@/config/server-env';
import type { createSupabaseAdminClient } from '@/lib/supabase/admin';

import { LinearSyncError, syncFeedbackIssue } from './linear';
import { feedbackAreaSchema, feedbackTypeSchema } from './schema';

type AdminClient = Awaited<ReturnType<typeof createSupabaseAdminClient>>;

const BATCH_SIZE = 3;

const claimedReportSchema = z.object({
  report_id: z.uuid(),
  feedback_type: feedbackTypeSchema,
  feedback_description: z.string().min(10).max(2000),
  area: feedbackAreaSchema,
  created_at: z.iso.datetime({ offset: true }),
  lease_token: z.uuid(),
  allow_create: z.boolean(),
});

type ClaimedReport = z.infer<typeof claimedReportSchema>;

type DispatchOutcome = 'synced' | 'retry' | 'leaseLost' | 'rejected';

export interface FeedbackDispatchResult {
  claimed: number;
  synced: number;
  retry: number;
  leaseLost: number;
  failed: number;
  rejected: number;
}

const processReport = async (
  db: AdminClient,
  config: LinearFeedbackConfig,
  report: ClaimedReport,
): Promise<DispatchOutcome> => {
  let issueId: string;

  try {
    issueId = await syncFeedbackIssue(
      config,
      {
        id: report.report_id,
        type: report.feedback_type,
        description: report.feedback_description,
        area: report.area,
        createdAt: report.created_at,
      },
      report.allow_create,
    );
  } catch (failure) {
    const code =
      failure instanceof LinearSyncError
        ? failure.code
        : 'LINEAR_SYNC_UNCONFIRMED';
    const { data, error } = await db.rpc('finish_feedback_sync', {
      p_report_id: report.report_id,
      p_lease: report.lease_token,
      p_error: code,
    });

    if (error) {
      throw new Error('FEEDBACK_RETRY_PERSISTENCE_FAILED');
    }

    if (data !== true) return 'leaseLost';
    return code === 'LINEAR_REJECTED' ? 'rejected' : 'retry';
  }

  const { data, error } = await db.rpc('finish_feedback_sync', {
    p_report_id: report.report_id,
    p_lease: report.lease_token,
    p_issue_id: issueId,
  });

  if (error) {
    throw new Error('FEEDBACK_SYNC_PERSISTENCE_FAILED');
  }

  return data === true ? 'synced' : 'leaseLost';
};

export const dispatchFeedback = async (
  db: AdminClient,
  config: LinearFeedbackConfig,
): Promise<FeedbackDispatchResult> => {
  const { data, error } = await db.rpc('reserve_feedback_reports', {
    p_limit: BATCH_SIZE,
  });

  if (error) {
    throw new Error('FEEDBACK_CLAIM_FAILED');
  }

  const reports = z.array(claimedReportSchema).parse(data);

  const summary: FeedbackDispatchResult = {
    claimed: reports.length,
    synced: 0,
    retry: 0,
    leaseLost: 0,
    failed: 0,
    rejected: 0,
  };

  const results = await Promise.allSettled(
    reports.map((report) => processReport(db, config, report)),
  );

  for (const result of results) {
    if (result.status === 'rejected') {
      summary.failed += 1;
      continue;
    }

    summary[result.value] += 1;
  }

  return summary;
};
