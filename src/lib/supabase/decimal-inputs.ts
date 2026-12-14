import type { Database as GeneratedDatabase } from './database.types';

type Public = GeneratedDatabase['public'];
type Functions = Public['Functions'];

// These RPCs accept exact numeric text over PostgREST. The generator also
// omits SQL argument nullability, so declare it at these specific call sites.
type RpcArgs<Name extends keyof Functions, Changes> = Omit<
  Functions[Name],
  'Args'
> & {
  Args: Omit<Functions[Name]['Args'], keyof Changes> & Changes;
};
type CreditAmounts = {
  p_principal: string | null;
  p_rate_type: Public['Enums']['rate_type'] | null;
  p_known_installment_amount?: string | null;
};
type CreditTerms = CreditAmounts & {
  p_interest_rate: string | null;
  p_category_id: string | null;
};
type AccountTerms = { p_amount: string; p_category_id: string | null };
type IncomeTerms = AccountTerms & {
  p_frequency: Public['Enums']['recurring_frequency'] | null;
};

type FinanceFunctions = {
  create_credit: RpcArgs<
    'create_credit',
    CreditTerms & { p_historical_paid_on?: string | null }
  >;
  update_credit: RpcArgs<'update_credit', CreditTerms>;
  preview_credit_plan: Omit<
    RpcArgs<
      'preview_credit_plan',
      CreditAmounts & { p_rate_percent: string | null }
    >,
    'Returns'
  > & {
    Returns: {
      installment_amount: string;
      total: string;
      interest: string | null;
    }[];
  };
  create_simple_account: RpcArgs<
    'create_simple_account',
    AccountTerms & {
      p_historical_paid_amount?: string;
      p_historical_paid_on?: string | null;
    }
  >;
  update_simple_account: RpcArgs<'update_simple_account', AccountTerms>;
  create_income: RpcArgs<'create_income', IncomeTerms>;
  update_income: RpcArgs<'update_income', IncomeTerms>;
  pay_simple_account: RpcArgs<'pay_simple_account', { p_amount: string }>;
  settle_credit: RpcArgs<
    'settle_credit',
    { p_amount: string; p_expected_principal: string | null }
  >;
  get_credit_settlement_quote: Omit<
    Functions['get_credit_settlement_quote'],
    'Returns'
  > & {
    Returns: {
      principal_remaining: string | null;
      contractual_remaining: string;
    }[];
  };
};

export type Database = Omit<GeneratedDatabase, 'public'> & {
  public: Omit<Public, 'Functions'> & {
    Functions: Omit<Functions, keyof FinanceFunctions> & FinanceFunctions;
  };
};
