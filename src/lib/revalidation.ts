import { refresh } from 'next/cache';

export const refreshCurrentRoute = () => {
  refresh();
};
