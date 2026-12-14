import { revalidatePath } from 'next/cache';

export const refreshFinancialViews = () => {
  revalidatePath('/', 'layout');
};
