import Link from 'next/link';

export default async function AuthErrorPage({
  searchParams,
}: PageProps<'/auth/error'>) {
  const recovery = (await searchParams).flow === 'recovery';
  return (
    <section className="space-y-4">
      <h1 className="typography--h1 font-semibold">
        {recovery
          ? 'No pudimos verificar el enlace de recuperación'
          : 'No pudimos completar la autenticación'}
      </h1>
      <p className="typography--body text-muted">
        {recovery
          ? 'No se cambió tu contraseña.'
          : 'Si intentabas vincular Google, puedes volver a intentarlo desde tu perfil.'}
      </p>
      <div className="flex flex-wrap gap-4">
        <Link href="/dashboard" className="text-accent underline">
          Volver a mi cuenta
        </Link>
        {!recovery && (
          <Link href="/settings/profile" className="text-accent underline">
            Ir a mi perfil
          </Link>
        )}
      </div>
    </section>
  );
}
