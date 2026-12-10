export type ActionState = {
  status: 'idle' | 'success' | 'error';
  message?: string;
  fieldErrors?: Record<string, string[]>;
};

export const IDLE_STATE: ActionState = { status: 'idle' };

export function actionError(
  message: string,
  fieldErrors?: Record<string, string[]>,
): ActionState {
  return { status: 'error', message, fieldErrors };
}

export function actionSuccess(message?: string): ActionState {
  return { status: 'success', message };
}

export function fieldErrorsFrom(error: {
  issues: Array<{ path: PropertyKey[]; message: string }>;
}): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join('.') || 'form';
    result[key] = [...(result[key] ?? []), issue.message];
  }
  return result;
}
