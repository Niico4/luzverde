export const incomeStates = [
  { key: "todos", label: "Todos" },
  { key: "por-recibir", label: "Por recibir" },
  { key: "recibidos", label: "Recibidos" },
];
export const incomeTypes = [
  { key: "todos", label: "Todos los tipos" },
  { key: "unicos", label: "Únicos" },
  { key: "recurrentes", label: "Recurrentes" },
];
export function incomeFilters({ view, tipo }: { view?: string; tipo?: string }) {
  return {
    state: incomeStates.find((item) => item.key === view)?.key ?? "todos",
    type: incomeTypes.find((item) => item.key === (tipo ?? view))?.key ?? "todos",
  };
}
export function incomeHref(state: string, type: string, id?: string) {
  const params = new URLSearchParams();
  if (state !== "todos") params.set("view", state);
  if (type !== "todos") params.set("tipo", type);
  return `/incomes${id ? `/${id}` : ""}${params.size ? `?${params}` : ""}`;
}
