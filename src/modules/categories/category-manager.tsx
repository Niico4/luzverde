"use client";

import {
  IconCategory,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconPencil,
  IconPlus,
  IconTrash,
  IconX,
} from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Badge, Card, EmptyState } from "@/components/ui/card";
import { FormError, FormSuccess } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { ActionState } from "@/lib/action-state";
import {
  createCategoryAction,
  deleteCategoryAction,
  renameCategoryAction,
  setCategoryHiddenAction,
} from "@/modules/categories/actions";
import type { CategoryRow } from "@/modules/finance/types";

type CategoryWithHidden = CategoryRow & { hidden: boolean };

const scopes = [
  { key: "CREDIT", label: "Créditos" },
  { key: "SIMPLE_ACCOUNT", label: "Cuentas" },
  { key: "INCOME", label: "Ingresos" },
] as const;

function useAction() {
  const router = useRouter();
  const [state, setState] = useState<ActionState>({ status: "idle" });
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<ActionState>) => {
    startTransition(async () => {
      const result = await action();
      setState(result);
      if (result.status === "success") router.refresh();
    });
  };
  return { state, setState, pending, run };
}

export function CategoryManager({ categories }: { categories: CategoryWithHidden[] }) {
  const [scope, setScope] = useState<(typeof scopes)[number]["key"]>("CREDIT");
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");
  const { state, setState, pending, run } = useAction();

  const visible = categories.filter((category) => category.entity_scope === scope);

  return (
    <div className="space-y-5">
      <div
        className="flex gap-2 overflow-x-auto no-scrollbar"
        role="tablist"
        aria-label="Tipos de categoría"
      >
        {scopes.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={scope === item.key}
            onClick={() => {
              setScope(item.key);
              setEditingId(null);
              setState({ status: "idle" });
            }}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-medium ${
              scope === item.key ? "bg-brand text-white" : "bg-surface-subtle text-ink-soft"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <Card className="space-y-3">
        <p className="flex items-center gap-2 text-[15px] font-semibold">
          <IconPlus size={17} /> Nueva categoría
        </p>
        <div className="flex gap-2">
          <Input
            aria-label="Nombre de la categoría"
            placeholder="Ej. Mascotas"
            value={name}
            maxLength={80}
            onChange={(event) => setName(event.target.value)}
          />
          <Button
            disabled={pending || name.trim().length === 0}
            onClick={() =>
              run(async () => {
                const result = await createCategoryAction({ name, entityScope: scope });
                if (result.status === "success") setName("");
                return result;
              })
            }
          >
            Crear
          </Button>
        </div>
        <FormError message={state.status === "error" ? state.message : undefined} />
        <FormSuccess message={state.status === "success" ? state.message : undefined} />
      </Card>

      <div className="space-y-2.5">
        {visible.length === 0 ? (
          <EmptyState
            icon={<IconCategory size={24} />}
            title="Sin categorías"
            description="Crea una categoría para clasificar tus registros de este tipo."
          />
        ) : (
          visible.map((category) => (
            <Card key={category.id} className="p-3.5">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-surface-subtle text-ink-soft">
                  <IconCategory size={17} />
                </span>
                {editingId === category.id ? (
                  <div className="flex min-w-0 flex-1 gap-2">
                    <Input
                      aria-label="Nuevo nombre"
                      value={editingName}
                      maxLength={80}
                      onChange={(event) => setEditingName(event.target.value)}
                    />
                    <Button
                      size="icon"
                      aria-label="Guardar nombre"
                      disabled={pending}
                      onClick={() =>
                        run(async () => {
                          const result = await renameCategoryAction(category.id, editingName);
                          if (result.status === "success") setEditingId(null);
                          return result;
                        })
                      }
                    >
                      <IconCheck size={17} />
                    </Button>
                    <Button
                      size="icon"
                      variant="outline"
                      aria-label="Cancelar"
                      onClick={() => setEditingId(null)}
                    >
                      <IconX size={17} />
                    </Button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] font-medium">{category.name}</p>
                      <div className="mt-0.5 flex items-center gap-2">
                        {category.is_system ? (
                          <Badge tone="neutral">Predeterminada</Badge>
                        ) : (
                          <Badge tone="mint">Propia</Badge>
                        )}
                        {category.hidden ? <Badge tone="warning">Oculta</Badge> : null}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {category.is_system ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={pending}
                          onClick={() =>
                            run(() => setCategoryHiddenAction(category.id, !category.hidden))
                          }
                        >
                          {category.hidden ? <IconEye size={16} /> : <IconEyeOff size={16} />}
                          {category.hidden ? "Mostrar" : "Ocultar"}
                        </Button>
                      ) : (
                        <>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Renombrar ${category.name}`}
                            onClick={() => {
                              setEditingId(category.id);
                              setEditingName(category.name);
                            }}
                          >
                            <IconPencil size={16} />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Eliminar ${category.name}`}
                            className="text-error hover:bg-danger/5"
                            disabled={pending}
                            onClick={() => {
                              if (window.confirm(`¿Eliminar la categoría "${category.name}"?`)) {
                                run(() => deleteCategoryAction(category.id));
                              }
                            }}
                          >
                            <IconTrash size={16} />
                          </Button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
            </Card>
          ))
        )}
      </div>

      <div className="rounded-2xl bg-surface-subtle p-4 text-[12px] text-ink-soft">
        Las categorías predeterminadas se comparten con todos los usuarios. Puedes ocultarlas para
        que no aparezcan en tus formularios, pero no editarlas ni eliminarlas.
      </div>
    </div>
  );
}
