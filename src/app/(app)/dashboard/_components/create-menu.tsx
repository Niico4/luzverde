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

import { cn } from '@/lib/cn';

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
      <Button variant="primary" className="min-h-11 shrink-0">
        <IconPlus size={19} strokeWidth={2} aria-hidden="true" />
        Anotar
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
            className={cn(
              'text-foreground max-h-[85dvh] gap-4 overflow-hidden',
              'max-sm:mt-auto max-sm:mb-0 max-sm:w-full max-sm:max-w-none',
              'max-sm:rounded-t-3xl max-sm:rounded-b-none',
              'max-sm:pt-5',
              'max-sm:pr-[max(1rem,var(--safe-right))]',
              'max-sm:pl-[max(1rem,var(--safe-left))]',
              'max-sm:pb-[calc(1rem+var(--safe-bottom))]',
            )}
          >
            {({ close }) => (
              <>
                <Modal.CloseTrigger
                  aria-label="Cerrar"
                  className="text-muted size-11 bg-transparent hover:bg-neutral-100"
                />

                <Modal.Header className="shrink-0 gap-1 pr-12">
                  <Modal.Heading className="typography typography--h2">
                    ¿Qué quieres registrar?
                  </Modal.Heading>

                  <p
                    id={descriptionId}
                    className="typography typography--body-sm text-muted"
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
                          className="group border-border hover:bg-accent/5 active:bg-accent/10 focus-visible:outline-accent flex items-center gap-3 rounded-xl border p-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                        >
                          <span className="bg-accent/10 text-accent flex size-11 shrink-0 items-center justify-center rounded-lg">
                            <Icon
                              size={23}
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </span>

                          <span className="min-w-0 flex-1 space-y-1">
                            <span className="typography typography--body-sm block font-semibold text-neutral-700">
                              {label}
                            </span>

                            <span className="typography typography--body-xs text-muted block">
                              {description}
                            </span>
                          </span>

                          <IconChevronRight
                            size={18}
                            aria-hidden="true"
                            className="text-muted shrink-0 transition-transform motion-safe:group-hover:translate-x-0.5"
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
