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
import { useState } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';

import { AUTH_INPUT_GROUP_CLASS_NAME } from '../auth.constants';

interface PasswordFieldProps {
  label: string;
  registration: UseFormRegisterReturn;
  autoComplete: 'current-password' | 'new-password';
  placeholder?: string;
  description?: string;
  error?: string;
  isRequired?: boolean;
}

export const PasswordField = ({
  label,
  registration,
  autoComplete,
  placeholder,
  description,
  error,
  isRequired = true,
}: PasswordFieldProps) => {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <TextField
      fullWidth
      name={registration.name}
      isInvalid={Boolean(error)}
      isRequired={isRequired}
    >
      <Label>{label}</Label>

      <InputGroup
        fullWidth
        variant="primary"
        className={AUTH_INPUT_GROUP_CLASS_NAME}
      >
        <InputGroup.Prefix>
          <IconLock size={18} stroke={1.5} aria-hidden="true" />
        </InputGroup.Prefix>

        <InputGroup.Input
          {...registration}
          type={isVisible ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder={placeholder}
          className="text-base"
        />

        <InputGroup.Suffix className="pr-1">
          <Button
            isIconOnly
            type="button"
            variant="ghost"
            size="sm"
            aria-label={isVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            aria-pressed={isVisible}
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
