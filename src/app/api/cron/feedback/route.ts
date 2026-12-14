import 'server-only';

import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';

import {
  getCronSecret,
  getLinearFeedbackConfig,
  getSupabaseSecretKey,
  isLinearFeedbackEnabled,
} from '@/config/server-env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { dispatchFeedback } from '@/modules/feedback/dispatch';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

const isAuthorized = (request: Request, secret: string): boolean => {
  const authorization = request.headers.get('authorization');

  if (!authorization) {
    return false;
  }

  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authorization);

  return (
    expected.length === received.length && timingSafeEqual(expected, received)
  );
};

export async function POST(request: Request) {
  try {
    const secret = getCronSecret();

    if (!secret) {
      return NextResponse.json(
        { error: 'CRON_NOT_CONFIGURED' },
        { status: 503 },
      );
    }

    if (!isAuthorized(request, secret)) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    if (!isLinearFeedbackEnabled()) {
      return NextResponse.json({
        success: true,
        status: 'disabled',
      });
    }

    if (!getSupabaseSecretKey()) {
      return NextResponse.json(
        { error: 'SUPABASE_NOT_CONFIGURED' },
        { status: 503 },
      );
    }

    const config = getLinearFeedbackConfig();
    const supabase = createSupabaseAdminClient();

    const result = await dispatchFeedback(supabase, config);

    const success =
      result.rejected === 0 &&
      result.failed === 0 &&
      result.retry === 0 &&
      result.leaseLost === 0;

    return NextResponse.json(
      {
        success,
        ...result,
      },
      {
        status: success ? 200 : 503,
      },
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: 'FEEDBACK_DISPATCH_FAILED',
      },
      { status: 503 },
    );
  }
}
