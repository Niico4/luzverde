import { redirect } from 'next/navigation';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import { acceptanceSchema } from '@/modules/legal/acceptance';
import { ConsentForm } from '@/modules/legal/consent-form';

export default function AcceptPage() {
  async function accept(input: unknown) {
    'use server';
    const values = acceptanceSchema.parse(input);
    const db = await createSupabaseServerClient();
    const { error } = await db.rpc('accept_current_documents', {
      p_terms: values.terms,
      p_privacy: values.privacy,
      p_adult: values.adult,
      p_authorized: values.authorized,
      p_accepted: values.accepted,
    });
    if (error) throw new Error('No se pudo registrar la autorización.');
    redirect('/dashboard');
  }
  return <ConsentForm onAccept={accept} />;
}
