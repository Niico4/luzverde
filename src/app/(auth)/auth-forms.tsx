"use client";

import { IconArrowRight } from "@tabler/icons-react";
import Link from "next/link";
import { Field, FormError, FormSuccess } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SubmitButton } from "@/components/ui/submit-button";
import { useActionForm } from "@/lib/use-action-form";
import {
  forgotPasswordAction,
  loginAction,
  registerAction,
  resetPasswordAction,
} from "@/modules/auth/actions";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from "@/modules/auth/schema";

export function LoginForm() {
  const { form, state, submit, pending } = useActionForm(loginSchema, loginAction);
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <div>
      <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">Hola de nuevo</h1>
      <p className="mt-1 text-[15px] text-ink-soft">
        Inicia sesión para ver qué pasa con tu dinero.
      </p>
      <form className="mt-7 space-y-4" onSubmit={submit} noValidate>
        <FormError message={state.status === "error" ? state.message : undefined} />
        <Field label="Correo electrónico" htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="tu@correo.com"
            {...register("email")}
          />
        </Field>
        <Field label="Contraseña" htmlFor="password" error={errors.password?.message}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="Tu contraseña"
            {...register("password")}
          />
        </Field>
        <div className="text-right">
          <Link href="/forgot-password" className="text-sm font-medium text-brand">
            ¿Olvidaste tu contraseña?
          </Link>
        </div>
        <SubmitButton pending={pending} pendingLabel="Ingresando…">
          Iniciar sesión
        </SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm text-ink-soft">
        ¿Aún no tienes cuenta?{" "}
        <Link href="/register" className="font-semibold text-brand">
          Crear cuenta
        </Link>
      </p>
      {pending ? <p className="sr-only">Ingresando</p> : null}
    </div>
  );
}

export function RegisterForm() {
  const { form, state, submit, pending } = useActionForm(registerSchema, registerAction);
  const {
    register,
    formState: { errors },
  } = form;

  if (state.status === "success") {
    return (
      <div>
        <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">Revisa tu correo</h1>
        <div className="mt-5">
          <FormSuccess message={state.message} />
        </div>
        <Link
          href="/login"
          className="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-brand px-4 font-medium text-white"
        >
          Volver a iniciar sesión
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">Crea tu cuenta</h1>
      <p className="mt-1 text-[15px] text-ink-soft">Empieza a organizar tus finanzas personales.</p>
      <form className="mt-7 space-y-4" onSubmit={submit} noValidate>
        <FormError message={state.status === "error" ? state.message : undefined} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Nombre" htmlFor="firstName" error={errors.firstName?.message}>
            <Input id="firstName" autoComplete="given-name" {...register("firstName")} />
          </Field>
          <Field label="Apellido" htmlFor="lastName" optional error={errors.lastName?.message}>
            <Input id="lastName" autoComplete="family-name" {...register("lastName")} />
          </Field>
        </div>
        <Field label="Correo electrónico" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" {...register("email")} />
        </Field>
        <Field
          label="Contraseña"
          htmlFor="password"
          hint="Mínimo 8 caracteres, con una letra y un número."
          error={errors.password?.message}
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            {...register("password")}
          />
        </Field>
        <Field
          label="Confirma tu contraseña"
          htmlFor="confirmPassword"
          error={errors.confirmPassword?.message}
        >
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            {...register("confirmPassword")}
          />
        </Field>
        <SubmitButton pending={pending} pendingLabel="Creando cuenta…">
          Crear cuenta
        </SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm text-ink-soft">
        ¿Ya tienes cuenta?{" "}
        <Link href="/login" className="font-semibold text-brand">
          Inicia sesión
        </Link>
      </p>
    </div>
  );
}

export function ForgotPasswordForm() {
  const { form, state, submit, pending } = useActionForm(
    forgotPasswordSchema,
    forgotPasswordAction,
  );
  const {
    register,
    formState: { errors },
  } = form;

  if (state.status === "success") {
    return (
      <div>
        <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">Revisa tu correo</h1>
        <div className="mt-5">
          <FormSuccess message={state.message} />
        </div>
        <Link
          href="/login"
          className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-brand"
        >
          Volver a iniciar sesión <IconArrowRight size={16} />
        </Link>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">Recupera tu acceso</h1>
      <p className="mt-1 text-[15px] text-ink-soft">
        Te enviaremos un enlace para crear una nueva contraseña.
      </p>
      <form className="mt-7 space-y-4" onSubmit={submit} noValidate>
        <FormError message={state.status === "error" ? state.message : undefined} />
        <Field label="Correo electrónico" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" {...register("email")} />
        </Field>
        <SubmitButton pending={pending} pendingLabel="Enviando…">
          Enviar enlace
        </SubmitButton>
      </form>
      <Link href="/login" className="mt-6 block text-center text-sm font-medium text-brand">
        Volver a iniciar sesión
      </Link>
    </div>
  );
}

export function ResetPasswordForm() {
  const { form, state, submit, pending } = useActionForm(resetPasswordSchema, resetPasswordAction);
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <div>
      <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">Nueva contraseña</h1>
      <p className="mt-1 text-[15px] text-ink-soft">Elige una contraseña segura para tu cuenta.</p>
      <form className="mt-7 space-y-4" onSubmit={submit} noValidate>
        <FormError message={state.status === "error" ? state.message : undefined} />
        <Field
          label="Contraseña"
          htmlFor="password"
          hint="Mínimo 8 caracteres, con una letra y un número."
          error={errors.password?.message}
        >
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            {...register("password")}
          />
        </Field>
        <Field
          label="Confirma tu contraseña"
          htmlFor="confirmPassword"
          error={errors.confirmPassword?.message}
        >
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            {...register("confirmPassword")}
          />
        </Field>
        <SubmitButton pending={pending} pendingLabel="Guardando…">
          Guardar contraseña
        </SubmitButton>
      </form>
    </div>
  );
}
