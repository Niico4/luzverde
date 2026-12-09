import type { Metadata } from "next";
import { ProviderButtons } from "@/modules/auth/provider-buttons";
import { enabledProviders } from "@/modules/auth/providers";
import { LoginForm } from "../auth-forms";

export const metadata: Metadata = { title: "Iniciar sesión" };

export default function LoginPage() {
  return (
    <>
      <LoginForm />
      <ProviderButtons providers={enabledProviders()} />
    </>
  );
}
