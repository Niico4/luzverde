drop index public.installments_credit_idx;

create index incomes_user_received_date_idx
on public.incomes (user_id, received_business_date)
where state = 'received'
  and received_business_date is not null;