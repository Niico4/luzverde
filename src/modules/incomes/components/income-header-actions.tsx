'use client';

import { toast } from '@heroui/react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';

import { DetailHeaderActions } from '@/components/detail-header-action';

import { deleteIncomeAction } from '../actions';

interface IncomeHeaderActionsProps {
  income: {
    id: string;
    title: string;
    received: boolean;
    editRevision: string;
    isSeriesRoot: boolean;
  };
  back: string;
}

export const IncomeHeaderActions = ({
  income,
  back,
}: IncomeHeaderActionsProps) => {
  const router = useRouter();

  const canDelete = !income.isSeriesRoot;

  const handleDelete = async () => {
    const result = await deleteIncomeAction({
      id: income.id,
      expectedRevision: income.editRevision,
      confirmReceived: income.received,
    });

    if (result.status === 'success') {
      toast.success('Ingreso eliminado correctamente.');
      router.replace(back as Route);
    }

    return result;
  };

  return (
    <DetailHeaderActions
      editHref={`/incomes/${income.id}/edit`}
      editLabel="Editar ingreso"
      deleteConfirmation={
        canDelete
          ? {
              title: '¿Eliminar este ingreso?',
              description: (
                <>
                  Se eliminará{' '}
                  <strong className="font-medium text-foreground">
                    {income.title}
                  </strong>
                  .{' '}
                  {income.received
                    ? 'Este ingreso ya fue recibido. Eliminarlo modificará tus métricas financieras reales.'
                    : 'Se eliminará de tus ingresos esperados.'}{' '}
                  Esta acción no se puede deshacer.
                </>
              ),
              confirmLabel: 'Eliminar ingreso',
              confirmationLabel: income.received
                ? 'Entiendo que este ingreso ya fue recibido y quiero eliminarlo.'
                : undefined,
            }
          : undefined
      }
      deleteAction={canDelete ? handleDelete : undefined}
      deleteRecovery={
        canDelete
          ? {
              currentHref: `/incomes/${income.id}` as Route,
              currentLabel: 'Consultar ingreso vigente (nueva pestaña)',
              reloadLabel: 'Descartar confirmación y recargar versión vigente',
            }
          : undefined
      }
    />
  );
};
