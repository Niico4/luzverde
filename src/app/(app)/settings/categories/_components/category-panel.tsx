import {
  Button,
  Card,
  Dropdown,
  Label,
  Separator,
  Spinner,
  Typography,
  toast,
} from '@heroui/react';
import {
  IconCategory,
  IconDotsVertical,
  IconEye,
  IconEyeOff,
  IconInfoCircle,
  IconPencil,
  IconTrash,
} from '@tabler/icons-react';
import { unstable_rethrow, useRouter } from 'next/navigation';
import { Fragment, useState } from 'react';

import { DeleteConfirmationDialog } from '@/components/delete-confirmation-dialog';
import { IllustratedEmptyState } from '@/components/illustrated-empty-state';
import type { ActionState } from '@/lib/action-state';
import { cn } from '@/lib/cn';
import type {
  CategoryScope,
  CategoryWithHidden,
} from '@/modules/categories/schema';

import {
  createCategoryAction,
  deleteCategoryAction,
  renameCategoryAction,
  setCategoryHiddenAction,
} from '../actions';
import { CategoryNameForm } from './category-name-form';

interface CategoryPanelProps {
  scope: CategoryScope;
  description: string;
  categories: CategoryWithHidden[];
}

export const CategoryPanel = ({
  scope,
  description,
  categories,
}: CategoryPanelProps) => {
  const router = useRouter();

  const [pending, setPending] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);

  const [visibilityId, setVisibilityId] = useState<string | null>(null);

  const [deletingCategory, setDeletingCategory] =
    useState<CategoryWithHidden | null>(null);

  const run = async (action: () => Promise<ActionState>): Promise<boolean> => {
    if (pending) return false;

    setPending(true);

    try {
      const result = await action();

      if (result.status === 'error') {
        toast.danger('No pudimos completar la operación', {
          description: result.message,
        });

        return false;
      }

      if (result.status !== 'success') {
        return false;
      }

      toast.success(result.message);

      router.refresh();

      return true;
    } catch (error) {
      unstable_rethrow(error);

      toast.danger('No pudimos confirmar la operación', {
        description:
          'Actualiza la página y verifica los cambios antes de volver a intentarlo.',
      });

      return false;
    } finally {
      setPending(false);
    }
  };

  const toggleVisibility = async (category: CategoryWithHidden) => {
    setVisibilityId(category.id);

    try {
      await run(() => setCategoryHiddenAction(category.id, !category.hidden));
    } finally {
      setVisibilityId(null);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <Card className="min-w-0">
        <Card.Content className="flex min-w-0 flex-col gap-4">
          <header className="space-y-1">
            <Typography type="h2">Nueva categoría</Typography>

            <p className="typography--body-sm text-muted">{description}</p>
          </header>

          <CategoryNameForm
            disabled={pending}
            onSave={(name) =>
              run(() =>
                createCategoryAction({
                  name,
                  entityScope: scope,
                }),
              )
            }
          />
        </Card.Content>
      </Card>

      <section className="min-w-0 space-y-3">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <Typography type="h2">Tus categorías</Typography>

          <span
            aria-live="polite"
            className="typography--body-xs text-muted tabular-nums"
          >
            {categories.length}{' '}
            {categories.length === 1 ? 'categoría' : 'categorías'}
          </span>
        </header>

        {categories.length === 0 ? (
          <IllustratedEmptyState
            icon={IconCategory}
            title="Aún no tienes categorías"
            description="Crea una categoría para organizar mejor tus registros."
          />
        ) : (
          <Card className="min-w-0 p-2">
            <Card.Content className="min-w-0 gap-0">
              {categories.map((category, index) => {
                const isEditing = editingId === category.id;

                const isUpdatingVisibility = visibilityId === category.id;

                return (
                  <Fragment key={category.id}>
                    {index > 0 && <Separator />}

                    <div className="flex min-h-16 min-w-0 items-center gap-3 rounded-xl p-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-secondary text-muted">
                        <IconCategory
                          size={22}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </span>

                      {isEditing ? (
                        <div className="min-w-0 flex-1">
                          <CategoryNameForm
                            initialName={category.name}
                            disabled={pending}
                            onSave={(name) =>
                              run(() => renameCategoryAction(category.id, name))
                            }
                            onCancel={() => setEditingId(null)}
                            onSaved={() => setEditingId(null)}
                          />
                        </div>
                      ) : (
                        <>
                          <div className="min-w-0 flex-1 space-y-1">
                            <p
                              className={cn(
                                'typography--body font-medium wrap-break-word',
                                category.hidden && 'text-muted',
                              )}
                            >
                              {category.name}
                            </p>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span
                                className={cn(
                                  'typography--body-xs',
                                  category.is_system
                                    ? 'text-muted'
                                    : 'text-accent',
                                )}
                              >
                                {category.is_system
                                  ? 'Predeterminada'
                                  : 'Propia'}
                              </span>

                              {category.hidden && (
                                <span className="typography--body-xs inline-flex items-center gap-1 text-amber-600">
                                  <IconEyeOff
                                    size={14}
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                  Oculta
                                </span>
                              )}
                            </div>
                          </div>

                          {category.is_system ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              isDisabled={pending}
                              isPending={isUpdatingVisibility}
                              onPress={() => toggleVisibility(category)}
                              aria-label={`${
                                category.hidden ? 'Mostrar' : 'Ocultar'
                              } ${category.name}`}
                              className="shrink-0 gap-1.5 text-muted"
                            >
                              {isUpdatingVisibility ? (
                                <Spinner
                                  size="sm"
                                  color="current"
                                  aria-hidden="true"
                                />
                              ) : category.hidden ? (
                                <IconEye
                                  size={18}
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                              ) : (
                                <IconEyeOff
                                  size={18}
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                              )}

                              {category.hidden ? 'Mostrar' : 'Ocultar'}
                            </Button>
                          ) : (
                            <Dropdown>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                isIconOnly
                                isDisabled={pending}
                                aria-label={`Opciones de ${category.name}`}
                                className="shrink-0 text-muted"
                              >
                                <IconDotsVertical
                                  size={20}
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                              </Button>

                              <Dropdown.Popover placement="bottom end">
                                <Dropdown.Menu
                                  aria-label="Acciones de categoría"
                                  onAction={(key) => {
                                    if (key === 'rename') {
                                      setEditingId(category.id);
                                    }

                                    if (key === 'delete') {
                                      setDeletingCategory(category);
                                    }
                                  }}
                                >
                                  <Dropdown.Item
                                    id="rename"
                                    textValue="Renombrar"
                                  >
                                    <Label className="typography--body-sm flex-1">
                                      Renombrar
                                    </Label>

                                    <IconPencil
                                      size={18}
                                      strokeWidth={1.75}
                                      className="shrink-0 text-muted"
                                      aria-hidden="true"
                                    />
                                  </Dropdown.Item>

                                  <Dropdown.Item
                                    id="delete"
                                    variant="danger"
                                    textValue="Eliminar"
                                  >
                                    <Label className="typography--body-sm flex-1 text-red-600">
                                      Eliminar
                                    </Label>

                                    <IconTrash
                                      size={18}
                                      strokeWidth={1.75}
                                      className="shrink-0 text-red-600"
                                      aria-hidden="true"
                                    />
                                  </Dropdown.Item>
                                </Dropdown.Menu>
                              </Dropdown.Popover>
                            </Dropdown>
                          )}
                        </>
                      )}
                    </div>
                  </Fragment>
                );
              })}
            </Card.Content>
          </Card>
        )}
      </section>

      {/* Información */}
      <div className="flex items-start gap-2 px-1">
        <IconInfoCircle
          size={18}
          strokeWidth={1.75}
          className="shrink-0 text-muted"
          aria-hidden="true"
        />

        <p className="typography--body-xs text-muted">
          Las categorías predeterminadas se pueden ocultar para que no aparezcan
          en tus formularios. Las que crees tú también se pueden renombrar o
          eliminar.
        </p>
      </div>

      {deletingCategory && (
        <DeleteConfirmationDialog
          isOpen
          onOpenChange={(isOpen) => {
            if (!isOpen) {
              setDeletingCategory(null);
            }
          }}
          title="Eliminar categoría"
          description={
            <>
              ¿Quieres eliminar la categoría{' '}
              <strong>{deletingCategory.name}</strong>?
            </>
          }
          confirmLabel="Eliminar categoría"
          deleteAction={() => deleteCategoryAction(deletingCategory.id)}
        />
      )}
    </div>
  );
};
