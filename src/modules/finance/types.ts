import type { z } from "zod";
import type { categoryRowSchema } from "@/modules/categories/schema";
import type {
  accountRowSchema,
  categoryRefSchema,
  creditRowSchema,
  incomeRowSchema,
  installmentRowSchema,
  paymentRowSchema,
  rescheduleRowSchema,
} from "./read-contracts";

export type CreditRow = z.infer<typeof creditRowSchema>;
export type InstallmentRow = z.infer<typeof installmentRowSchema>;
export type SimpleAccountRow = z.infer<typeof accountRowSchema>;
export type IncomeRow = z.infer<typeof incomeRowSchema>;
export type PaymentRow = z.infer<typeof paymentRowSchema>;
export type CategoryRow = z.infer<typeof categoryRowSchema>;
export type ReschedulingRow = z.infer<typeof rescheduleRowSchema>;
export type CategoryRef = z.infer<typeof categoryRefSchema>;

export type CreditWithCategory = CreditRow & { category: CategoryRef | null };
export type AccountWithCategory = SimpleAccountRow & { category: CategoryRef | null };
export type IncomeWithCategory = IncomeRow & { category: CategoryRef | null };

export type PaymentWithAccount = PaymentRow & {
  account_type: "ACCOUNT_PAYABLE" | "ACCOUNT_RECEIVABLE" | null;
  account_title: string | null;
  credit_title: string | null;
};

export type ObligationKind = "installment" | "account";

export type ObligationItem = {
  kind: ObligationKind;
  id: string;
  href: string;
  title: string;
  context: string;
  amount: string;
  dueDate: string;
  direction: "OUTFLOW" | "INFLOW";
  state: "overdue" | "today" | "soon" | "pending";
  installmentNumber?: number;
  installmentCount?: number;
  categoryName?: string | null;
};

export type IncomeItem = {
  id: string;
  title: string;
  amount: string;
  scheduledDate: string;
  state: "pending" | "received";
  isRecurring: boolean;
  isSeriesRoot: boolean;
  frequency: string | null;
  categoryName?: string | null;
};

export type CategoryDistribution = {
  name: string;
  amount: string;
  share: number;
  color: string;
};
