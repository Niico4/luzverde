import type { Metadata } from "next";
import { ProviderButtons } from "@/modules/auth/provider-buttons";
import { enabledProviders } from "@/modules/auth/providers";
import { RegisterForm } from "../auth-forms";

export const metadata: Metadata = { title: "Crear cuenta" };

export default function RegisterPage() {
  return (
    <>
      <RegisterForm />
      <ProviderButtons providers={enabledProviders()} />
    </>
  );
}
