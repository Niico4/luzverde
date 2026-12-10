import { z } from "zod";
import { isValidISODate } from "@/lib/dates";
import { money, parseAmountInput } from "@/lib/money";

const isoDate = z.string().refine(isValidISODate, "Ingresa una fecha válida.");

function parseCount(value: unknown): number {
  if (typeof value === "number") return value;
  return typeof value === "string" && /^\d+$/.test(value.trim()) ? Number(value) : NaN;
}

const amount = z.unknown().transform((value, ctx) => {
  const parsed = parseAmountInput(value);
  if (parsed === null || parsed === "0.00") {
    ctx.addIssue({
      code: "custom",
      message: "Ingresa un monto mayor a $0, sin separadores de miles y con hasta dos decimales.",
    });
    return z.NEVER;
  }
  return parsed;
});

const optionalAmount = z.unknown().transform((value, ctx) => {
  if (value === "" || value === null || value === undefined) return "0.00";
  const parsed = parseAmountInput(value);
  if (parsed === null) {
    ctx.addIssue({
      code: "custom",
      message: "Ingresa un monto sin separadores de miles y con hasta dos decimales.",
    });
    return z.NEVER;
  }
  return parsed;
});

const rate = z.unknown().transform((value, ctx) => {
  const text = typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
  const normalized = text.replace(",", ".");
  if (!/^\d+(?:\.\d{1,6})?$/.test(normalized) || money(normalized).gte(1000)) {
    ctx.addIssue({
      code: "custom",
      message: "Ingresa un porcentaje menor que 1000 con hasta 6 decimales.",
    });
    return z.NEVER;
  }
  return money(normalized).toFixed(6);
});

const installmentCount = z.unknown().transform((value, ctx) => {
  const parsed = parseCount(value);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 360) {
    ctx.addIssue({ code: "custom", message: "Usa entre 1 y 360 cuotas." });
    return z.NEVER;
  }
  return parsed;
});

const historicalInstallments = z.unknown().transform((value, ctx) => {
  const parsed = parseCount(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    ctx.addIssue({ code: "custom", message: "Ingresa un número válido." });
    return z.NEVER;
  }
  return parsed;
});

const optionalText = (max: number) =>
  z.string().trim().max(max, "El texto es muy largo.").optional().default("");

export const creditTermsSchema = z.object({
  principal: amount,
  interestRate: rate,
  rateType: z.enum(["EA", "PERIODIC"]),
  installmentCount,
  firstDueDate: isoDate,
});

export const creditSchema = z
  .object({
    title: z.string().trim().min(1, "Ingresa un nombre.").max(120, "El nombre es muy largo."),
    creditorName: optionalText(120),
    description: optionalText(600),
    categoryId: z.string().uuid("Selecciona una categoría.").or(z.literal("")),
    ...creditTermsSchema.shape,
    startDate: isoDate,
    historicalPaidInstallments: historicalInstallments,
    historicalPaidOn: z.string().optional().default(""),
    requestId: z.string().uuid().optional(),
  })
  .refine((data) => data.firstDueDate > data.startDate, {
    path: ["firstDueDate"],
    message: "El primer vencimiento debe ser posterior a la fecha de inicio.",
  })
  .refine((data) => data.historicalPaidInstallments <= data.installmentCount, {
    path: ["historicalPaidInstallments"],
    message: "No puede superar el total de cuotas.",
  })
  .refine(
    (data) =>
      data.historicalPaidInstallments === 0 ||
      (isValidISODate(data.historicalPaidOn) && data.historicalPaidOn !== ""),
    { path: ["historicalPaidOn"], message: "Indica la fecha del último pago realizado." },
  );

export const updateCreditSchema = creditSchema.safeExtend({ id: z.string().uuid() });

export const accountSchema = z
  .object({
    type: z.enum(["ACCOUNT_PAYABLE", "ACCOUNT_RECEIVABLE"]),
    title: z.string().trim().min(1, "Ingresa un nombre.").max(120, "El nombre es muy largo."),
    counterpartyName: optionalText(120),
    description: optionalText(600),
    categoryId: z.string().uuid("Selecciona una categoría.").or(z.literal("")),
    amount,
    dueDate: isoDate,
    historicalPaidAmount: optionalAmount,
    historicalPaidOn: z.string().optional().default(""),
    requestId: z.string().uuid().optional(),
  })
  .refine((data) => money(data.historicalPaidAmount).lte(data.amount), {
    path: ["historicalPaidAmount"],
    message: "El pago histórico no puede superar el monto total.",
  })
  .refine(
    (data) =>
      data.historicalPaidAmount === "0.00" ||
      (isValidISODate(data.historicalPaidOn) && data.historicalPaidOn !== ""),
    { path: ["historicalPaidOn"], message: "Indica la fecha del pago histórico." },
  );

export const updateAccountSchema = accountSchema.safeExtend({ id: z.string().uuid() });

export const incomeSchema = z
  .object({
    title: z.string().trim().min(1, "Ingresa un nombre.").max(120, "El nombre es muy largo."),
    description: optionalText(600),
    categoryId: z.string().uuid("Selecciona una categoría.").or(z.literal("")),
    amount,
    scheduledDate: isoDate,
    isRecurring: z.boolean().default(false),
    frequency: z.enum(["WEEKLY", "SEMIMONTHLY", "MONTHLY"]).or(z.literal("")).default(""),
    received: z.boolean().default(false),
    confirmReceived: z.boolean().default(false),
    requestId: z.string().uuid().optional(),
  })
  .refine((data) => !data.isRecurring || data.frequency !== "", {
    path: ["frequency"],
    message: "Selecciona una frecuencia.",
  });

export const updateIncomeSchema = incomeSchema.safeExtend({ id: z.string().uuid() });

export const payInstallmentSchema = z.object({
  installmentId: z.string().uuid(),
  idempotencyKey: z.string().uuid(),
});

export const settleCreditSchema = z.object({
  creditId: z.string().uuid(),
  idempotencyKey: z.string().uuid(),
  amount,
  principalRemaining: z.string().regex(/^\d+(?:\.\d{1,2})?$/),
  contractualRemaining: z.string().regex(/^\d+(?:\.\d{1,2})?$/),
});

export const payAccountSchema = z.object({
  accountId: z.string().uuid(),
  amount,
  idempotencyKey: z.string().uuid(),
});

export const rescheduleSchema = z.object({
  accountId: z.string().uuid(),
  newDueDate: isoDate,
  reason: z.string().trim().max(300, "El motivo es muy largo.").optional().default(""),
  requestId: z.string().uuid().optional(),
});

export const idSchema = z.object({ id: z.string().uuid() });
