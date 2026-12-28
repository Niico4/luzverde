'use client';

import { Button, Modal } from '@heroui/react';
import {
  IconChevronRight,
  IconCoin,
  IconCreditCard,
  IconPlus,
  IconWallet,
} from '@tabler/icons-react';
import Link from 'next/link';
import { useId } from 'react';

import { NavigationPendingHint } from '@/components/navigation-pending-hint';

const createItems = [
  {
    href: '/credits/new',
    label: 'Nuevo crédito',
    description: 'Cuotas, interés y amortización',
    Icon: IconCreditCard,
  },
  {
    href: '/accounts/new',
    label: 'Nueva cuenta simple',
    description: 'Por pagar o por cobrar',
    Icon: IconWallet,
  },
  {
    href: '/incomes/new',
    label: 'Nuevo ingreso',
    description: 'Único o recurrente',
    Icon: IconCoin,
  },
] as const;

export const CreateMenu = () => {
  const descriptionId = useId();

  return (
    <Modal>
      <Button
        variant="ghost"
        aria-label="Anotar"
        className="size-11 min-w-0 shrink-0 gap-2 rounded-full border border-border bg-surface px-0 text-foreground data-[hovered=true]:bg-default lg:w-auto lg:px-4"
      >
        <IconPlus size={20} strokeWidth={1.75} aria-hidden="true" />
        <span className="hidden lg:inline">Anotar</span>
      </Button>

      <Modal.Backdrop>
        <Modal.Container
          placement="auto"
          scroll="inside"
          size="md"
          className="max-sm:p-0"
        >
          <Modal.Dialog
            aria-describedby={descriptionId}
            className="max-h-[85dvh] gap-4 overflow-hidden max-sm:mt-auto max-sm:mb-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-t-3xl max-sm:rounded-b-none max-sm:px-4 max-sm:pt-5 max-sm:pb-4"
          >
            {({ close }) => (
              <>
                <Modal.CloseTrigger aria-label="Cerrar" className="size-11" />

                <Modal.Header className="shrink-0 gap-1 pr-12">
                  <Modal.Heading className="typography--h2">
                    ¿Qué quieres registrar?
                  </Modal.Heading>

                  <p
                    id={descriptionId}
                    className="typography--body-sm text-muted"
                  >
                    Crea una obligación o un ingreso en pocos pasos.
                  </p>
                </Modal.Header>

                <Modal.Body className="min-h-0 overflow-y-auto overscroll-contain p-0">
                  <ul className="space-y-2">
                    {createItems.map(({ href, label, description, Icon }) => (
                      <li key={href}>
                        <Link
                          href={href}
                          onNavigate={() => close()}
                          className="group relative flex items-center gap-3 rounded-xl border border-border p-3 hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus active:bg-default motion-safe:transition-colors"
                        >
                          <NavigationPendingHint />
                          <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-default text-muted">
                            <Icon
                              size={23}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </span>

                          <span className="min-w-0 flex-1 space-y-1">
                            <span className="typography--body-sm block font-semibold text-foreground">
                              {label}
                            </span>

                            <span className="typography--body-xs block text-muted">
                              {description}
                            </span>
                          </span>

                          <IconChevronRight
                            size={18}
                            aria-hidden="true"
                            className="shrink-0 text-muted motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Modal.Body>

                <Modal.Footer className="shrink-0">
                  <Button
                    slot="close"
                    variant="outline"
                    className="min-h-11 w-full"
                  >
                    Cancelar
                  </Button>
                </Modal.Footer>
              </>
            )}
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </Modal>
  );
};
