import { revalidatePath } from 'next/cache';

export const refreshAppViews = () => {
  revalidatePath('/', 'layout');
};
