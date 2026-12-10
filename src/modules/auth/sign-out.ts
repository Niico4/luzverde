import 'client-only';

import { signOutAction } from './actions';

export const signOutCurrentDevice = async () => {
  let endpoint: string | undefined;

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();

      const subscription = await registration?.pushManager.getSubscription();

      if (subscription) {
        endpoint = subscription.endpoint;
        await subscription.unsubscribe();
      }
    }
  } catch {
    console.error('No se pudo retirar la suscripción push del dispositivo.');
  }

  await signOutAction(endpoint);
};
