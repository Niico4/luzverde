import {
  FieldError,
  Input,
  Label,
  ListBox,
  Select,
  TextArea,
  TextField,
  Typography,
} from '@heroui/react';
import type { Ref } from 'react';

import type { CategoryRow } from '@/modules/categories/schema';

interface TextFieldBinding {
  name: string;
  value: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  ref?: Ref<HTMLInputElement>;
  error?: string;
}

interface TextAreaBinding extends Omit<TextFieldBinding, 'ref'> {
  ref?: Ref<HTMLTextAreaElement>;
}

interface SelectFieldBinding extends Omit<TextFieldBinding, 'ref'> {
  ref?: Ref<HTMLButtonElement>;
}

interface IdentityFieldLabels {
  sectionTitle: string;
  sectionDescription: string;
  titleLabel: string;
  titlePlaceholder: string;
  counterpartyLabel: string;
  counterpartyPlaceholder: string;
  descriptionLabel: string;
  descriptionPlaceholder: string;
}

interface ObligationIdentityFieldsProps {
  labels: IdentityFieldLabels;
  categories: CategoryRow[];
  locked: boolean;
  title: TextFieldBinding;
  counterparty: TextFieldBinding;
  category: SelectFieldBinding;
  description: TextAreaBinding;
}

export const ObligationIdentityFields = ({
  labels,
  categories,
  locked,
  title,
  counterparty,
  category,
  description,
}: ObligationIdentityFieldsProps) => {
  return (
    <section className="min-w-0 space-y-4 rounded-2xl border border-border bg-surface p-4 sm:p-5">
      <header className="space-y-1">
        <Typography type="h4" weight="semibold">
          {labels.sectionTitle}
        </Typography>

        <Typography type="body-sm" color="muted">
          {labels.sectionDescription}
        </Typography>
      </header>

      <TextField
        name={title.name}
        value={title.value}
        onChange={title.onChange}
        onBlur={title.onBlur}
        isRequired
        isReadOnly={locked}
        isInvalid={Boolean(title.error)}
        validationBehavior="aria"
        className="w-full"
      >
        <Label isRequired>{labels.titleLabel}</Label>

        <Input
          ref={title.ref}
          variant="secondary"
          placeholder={labels.titlePlaceholder}
          className="w-full"
        />

        <FieldError>{title.error}</FieldError>
      </TextField>

      <div className="grid min-w-0 gap-4 sm:grid-cols-2">
        <TextField
          name={counterparty.name}
          value={counterparty.value}
          onChange={counterparty.onChange}
          onBlur={counterparty.onBlur}
          isReadOnly={locked}
          isInvalid={Boolean(counterparty.error)}
          validationBehavior="aria"
          className="w-full"
        >
          <Label>{labels.counterpartyLabel}</Label>

          <Input
            ref={counterparty.ref}
            variant="secondary"
            placeholder={labels.counterpartyPlaceholder}
            className="w-full"
          />

          <FieldError>{counterparty.error}</FieldError>
        </TextField>

        <Select
          name={category.name}
          value={category.value || 'none'}
          onChange={(value) => {
            category.onChange(
              typeof value === 'string' && value !== 'none' ? value : '',
            );
          }}
          onBlur={category.onBlur}
          isDisabled={locked}
          isInvalid={Boolean(category.error)}
          validationBehavior="aria"
          variant="secondary"
          fullWidth
        >
          <Label>Categoría</Label>

          <Select.Trigger ref={category.ref}>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>

          <Select.Popover>
            <ListBox>
              <ListBox.Item id="none" textValue="Sin categoría">
                Sin categoría
                <ListBox.ItemIndicator />
              </ListBox.Item>

              {categories.map((item) => (
                <ListBox.Item key={item.id} id={item.id} textValue={item.name}>
                  {item.name}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>

          <FieldError>{category.error}</FieldError>
        </Select>
      </div>

      <TextField
        name={description.name}
        value={description.value}
        onChange={description.onChange}
        onBlur={description.onBlur}
        isReadOnly={locked}
        isInvalid={Boolean(description.error)}
        validationBehavior="aria"
        className="w-full"
      >
        <Label>{labels.descriptionLabel}</Label>

        <TextArea
          ref={description.ref}
          variant="secondary"
          rows={3}
          placeholder={labels.descriptionPlaceholder}
          className="w-full resize-none"
        />

        <FieldError>{description.error}</FieldError>
      </TextField>
    </section>
  );
};
