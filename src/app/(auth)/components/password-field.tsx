'use client';

import {
  Button,
  Description,
  FieldError,
  InputGroup,
  Label,
  TextField,
} from '@heroui/react';
import { IconEye, IconEyeOff, IconLock } from '@tabler/icons-react';
import { type ReactNode, useState } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';

import { AUTH_INPUT_GROUP_CLASS_NAME } from '../auth.constants';

interface PasswordFieldProps {
  label: string;
  registration: UseFormRegisterReturn;
  autoComplete: 'current-password' | 'new-password';
  placeholder?: string;
  description?: string;
  error?: string;
  labelAction?: ReactNode;
}

export const PasswordField = ({
  label,
  registration,
  autoComplete,
  placeholder,
  description,
  error,
  labelAction,
}: PasswordFieldProps) => {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <TextField fullWidth name={registration.name} isInvalid={Boolean(error)}>
      <div className="flex w-full flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <Label>{label}</Label>

        {labelAction}
      </div>

      <InputGroup
        fullWidth
        variant="primary"
        className={AUTH_INPUT_GROUP_CLASS_NAME}
      >
        <InputGroup.Prefix>
          <IconLock size={18} stroke={1.5} aria-hidden="true" />
        </InputGroup.Prefix>

        <InputGroup.Input
          type={isVisible ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={placeholder}
          className="text-base"
          {...registration}
        />

        <InputGroup.Suffix className="pr-1">
          <Button
            isIconOnly
            type="button"
            variant="ghost"
            size="sm"
            aria-label={isVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            onPress={() => setIsVisible((visible) => !visible)}
          >
            {isVisible ? (
              <IconEyeOff size={18} stroke={1.5} aria-hidden="true" />
            ) : (
              <IconEye size={18} stroke={1.5} aria-hidden="true" />
            )}
          </Button>
        </InputGroup.Suffix>
      </InputGroup>

      {description && <Description>{description}</Description>}

      <FieldError>{error}</FieldError>
    </TextField>
  );
};
