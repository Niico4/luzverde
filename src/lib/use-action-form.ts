'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState, useTransition } from 'react';
import { type DefaultValues, type FieldValues, useForm } from 'react-hook-form';
import type { ZodType } from 'zod';

import { type ActionState, IDLE_STATE } from '@/lib/action-state';

export function useActionForm<
  Input extends FieldValues,
  Output extends FieldValues,
>(
  schema: ZodType<Output, Input>,
  action: (input: Output) => Promise<ActionState>,
  defaultValues?: DefaultValues<Input>,
) {
  const form = useForm<Input, unknown, Output>({
    resolver: zodResolver(schema),
    defaultValues,
  });

  const [state, setState] = useState<ActionState>(IDLE_STATE);
  const [pending, startTransition] = useTransition();
  const inFlight = useRef(false);

  const submit = form.handleSubmit((values) => {
    if (inFlight.current || pending) return;
    inFlight.current = true;
    startTransition(async () => {
      try {
        setState(await action(values));
      } finally {
        inFlight.current = false;
      }
    });
  });

  return { form, state, setState, pending, submit };
}

export function createRequestId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();

  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
