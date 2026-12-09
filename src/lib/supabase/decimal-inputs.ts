import type { Database as GeneratedDatabase } from "./database.types";

type Public = GeneratedDatabase["public"];
type Functions = Public["Functions"];

// These RPCs accept exact numeric text over PostgREST. The generator also
// omits SQL argument nullability, so declare it at these specific call sites.
type RpcArgs<Name extends keyof Functions, Changes> = Omit<Functions[Name], "Args"> & {
  Args: Omit<Functions[Name]["Args"], keyof Changes> & Changes;
};
type CreditTerms = { p_principal: string; p_interest_rate: string; p_category_id: string | null };
type AccountTerms = { p_amount: string; p_category_id: string | null };
type IncomeTerms = AccountTerms & { p_frequency: Public["Enums"]["recurring_frequency"] | null };

type FinanceFunctions = {
  create_credit: RpcArgs<"create_credit", CreditTerms & { p_historical_paid_on?: string | null }>;
  update_credit: RpcArgs<"update_credit", CreditTerms>;
  create_simple_account: RpcArgs<
    "create_simple_account",
    AccountTerms & {
      p_historical_paid_amount?: string;
      p_historical_paid_on?: string | null;
    }
  >;
  update_simple_account: RpcArgs<"update_simple_account", AccountTerms>;
  create_income: RpcArgs<"create_income", IncomeTerms>;
  update_income: RpcArgs<"update_income", IncomeTerms>;
  pay_simple_account: RpcArgs<"pay_simple_account", { p_amount: string }>;
  settle_credit: RpcArgs<"settle_credit", { p_amount: string }>;
};

export type Database = Omit<GeneratedDatabase, "public"> & {
  public: Omit<Public, "Functions"> & {
    Functions: Omit<Functions, keyof FinanceFunctions> & FinanceFunctions;
  };
};
