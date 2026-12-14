'use client';

import {
  Button,
  Description,
  FieldError,
  Label,
  Modal,
  Radio,
  RadioGroup,
  Spinner,
  TextArea,
  TextField,
  Typography,
  toast,
} from '@heroui/react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  IconBug,
  IconBulb,
  IconInfoCircle,
  IconMessageCircle,
  IconMessageReport,
} from '@tabler/icons-react';
import { unstable_rethrow, usePathname } from 'next/navigation';
import { useRef } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { cn } from '@/lib/cn';

import { submitFeedbackAction } from './actions';
import {
  type FeedbackArea,
  type FeedbackInput,
  type FeedbackOutput,
  type FeedbackType,
  feedbackAreaSchema,
  feedbackSchema,
} from './schema';

const feedbackOptions = [
  {
    value: 'bug',
    label: 'Reportar un problema',
    icon: IconBug,
  },
  {
    value: 'suggestion',
    label: 'Sugerir una mejora',
    icon: IconBulb,
  },
  {
    value: 'other',
    label: 'Otro comentario',
    icon: IconMessageCircle,
  },
] as const;

const feedbackCopy = {
  bug: {
    label: '¿Qué sucedió?',
    placeholder: 'Describe qué estabas haciendo y qué salió mal...',
  },
  suggestion: {
    label: '¿Qué te gustaría mejorar?',
    placeholder: 'Cuéntanos tu idea...',
  },
  other: {
    label: 'Cuéntanos',
    placeholder: 'Comparte tu comentario...',
  },
} satisfies Record<
  FeedbackType,
  {
    label: string;
    placeholder: string;
  }
>;

const defaultValues: FeedbackInput = {
  type: 'bug',
  description: '',
};

const getFeedbackArea = (pathname: string): FeedbackArea => {
  const segment = pathname.split('/')[1];
  const parsed = feedbackAreaSchema.safeParse(segment);

  return parsed.success ? parsed.data : 'other';
};

interface FeedbackDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

export const FeedbackDialog = ({
  isOpen,
  onOpenChange,
}: FeedbackDialogProps) => {
  const pathname = usePathname();
  const submitting = useRef(false);

  const requestRef = useRef<{
    id: string;
    fingerprint: string;
  } | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { isReady, isSubmitting },
  } = useForm<FeedbackInput, unknown, FeedbackOutput>({
    resolver: zodResolver(feedbackSchema),
    defaultValues,
    mode: 'onSubmit',
    reValidateMode: 'onChange',
  });

  const type = watch('type');
  const copy = feedbackCopy[type];

  const handleOpenChange = (open: boolean) => {
    if (submitting.current) return;

    if (!open) {
      reset(defaultValues);
    }

    onOpenChange(open);
  };

  const onSubmit = handleSubmit(async (data) => {
    const area = getFeedbackArea(pathname);

    const fingerprint = JSON.stringify({
      ...data,
      area,
    });

    if (requestRef.current?.fingerprint !== fingerprint) {
      requestRef.current = {
        id: crypto.randomUUID(),
        fingerprint,
      };
    }

    const requestId = requestRef.current.id;

    try {
      const result = await submitFeedbackAction({
        ...data,
        requestId,
        area,
      });

      if (result.status === 'error') {
        toast.danger('No pudimos enviar tu comentario', {
          description: result.message,
        });

        return;
      }

      if (result.status !== 'success') {
        throw new Error('Unexpected feedback result');
      }

      toast.success('¡Gracias por tu comentario!', {
        description: result.message,
      });

      requestRef.current = null;

      reset(defaultValues);
      onOpenChange(false);
    } catch (error) {
      unstable_rethrow(error);

      toast.danger('No pudimos confirmar el envío', {
        description: 'Puedes volver a intentarlo sin duplicar tu comentario.',
      });
    }
  });

  return (
    <Modal>
      <Modal.Backdrop
        isOpen={isOpen}
        onOpenChange={handleOpenChange}
        isDismissable={false}
        isKeyboardDismissDisabled={isSubmitting}
      >
        <Modal.Container size="md" scroll="inside">
          <Modal.Dialog aria-label="Enviar comentarios" className="gap-5">
            {!isSubmitting && <Modal.CloseTrigger />}

            <Modal.Header className="flex flex-row items-start gap-3 pr-8">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <IconMessageReport
                  size={24}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </span>

              <div className="min-w-0 flex-1 space-y-1">
                <Modal.Heading className="typography--h3">
                  Enviar comentarios
                </Modal.Heading>

                <Typography type="body-sm" color="muted">
                  Ayúdanos a mejorar LuzVerde.
                </Typography>
              </div>
            </Modal.Header>

            <form
              method="post"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                if (!isReady || submitting.current) return;
                submitting.current = true;
                void onSubmit(event).finally(() => {
                  submitting.current = false;
                });
              }}
              aria-busy={isSubmitting}
              className="flex min-h-0 flex-col gap-5"
            >
              <Modal.Body className="flex min-h-0 flex-col gap-5">
                <Controller
                  control={control}
                  name="type"
                  render={({ field, fieldState }) => (
                    <RadioGroup
                      name={field.name}
                      value={field.value}
                      onChange={field.onChange}
                      isDisabled={isSubmitting}
                      isInvalid={fieldState.invalid}
                      className="flex flex-col gap-2"
                    >
                      <Label>Tipo de comentario</Label>

                      <div className="flex flex-col gap-2">
                        {feedbackOptions.map((option) => {
                          const Icon = option.icon;
                          const selected = field.value === option.value;

                          return (
                            <Radio
                              key={option.value}
                              value={option.value}
                              className="m-0 w-full gap-0"
                            >
                              <Radio.Content
                                className={cn(
                                  'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 transition-colors',
                                  selected
                                    ? 'border-accent bg-accent-soft'
                                    : 'border-border hover:bg-surface-secondary',
                                )}
                              >
                                <Icon
                                  size={20}
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                  className={cn(
                                    'shrink-0',
                                    selected ? 'text-accent' : 'text-muted',
                                  )}
                                />

                                <span className="typography--body-sm min-w-0 flex-1 font-medium text-foreground">
                                  {option.label}
                                </span>

                                <Radio.Control className="shrink-0">
                                  <Radio.Indicator />
                                </Radio.Control>
                              </Radio.Content>
                            </Radio>
                          );
                        })}
                      </div>

                      {fieldState.error && (
                        <FieldError>{fieldState.error.message}</FieldError>
                      )}
                    </RadioGroup>
                  )}
                />

                <Controller
                  control={control}
                  name="description"
                  render={({ field, fieldState }) => (
                    <TextField
                      name={field.name}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      isDisabled={isSubmitting}
                      isInvalid={fieldState.invalid}
                      isRequired
                      className="flex flex-col gap-2"
                    >
                      <Label>{copy.label}</Label>

                      <TextArea
                        ref={field.ref}
                        variant="secondary"
                        rows={4}
                        maxLength={2000}
                        placeholder={copy.placeholder}
                        className="min-h-28 resize-none"
                      />

                      <div className="flex items-start justify-between gap-3">
                        <Description className="typography--body-xs">
                          No incluyas datos financieros sensibles ni
                          contraseñas.
                        </Description>

                        <span className="typography--body-xs shrink-0 text-muted tabular-nums">
                          {field.value.length}/2000
                        </span>
                      </div>

                      {fieldState.error && (
                        <FieldError>{fieldState.error.message}</FieldError>
                      )}
                    </TextField>
                  )}
                />

                <div className="flex items-start gap-2">
                  <IconInfoCircle
                    size={16}
                    strokeWidth={1.75}
                    className="mt-0.5 shrink-0 text-muted"
                    aria-hidden="true"
                  />

                  <Typography type="body-xs" color="muted">
                    Compartiremos con Linear tu comentario, su tipo, la sección,
                    la fecha y el identificador del reporte para poder
                    revisarlo.
                  </Typography>
                </div>
              </Modal.Body>

              <Modal.Footer className="shrink-0 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  isDisabled={isSubmitting}
                  onPress={() => handleOpenChange(false)}
                >
                  Cancelar
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                  isDisabled={!isReady || isSubmitting}
                  isPending={isSubmitting}
                >
                  {isSubmitting && (
                    <Spinner size="sm" color="current" aria-hidden="true" />
                  )}

                  {isSubmitting ? 'Enviando…' : 'Enviar comentario'}
                </Button>
              </Modal.Footer>
            </form>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};
