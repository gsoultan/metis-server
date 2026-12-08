import { Checkbox, NumberInput, Select, TextInput } from '@mantine/core';
import { useState } from 'react';

import type { FormField } from '../FormBuilder';

const LABEL = 'Default answer';
const DESCRIPTION = 'Used when nobody gives one. Optional.';

/**
 * What the field holds when nobody fills it in. Typed by the field's kind, so
 * a number's default is saved as a number and a checkbox's as true or false.
 */
export function DefaultValueInput({ field, onUpdate }: { field: FormField; onUpdate: (updates: Partial<FormField>) => void }) {
  const current = field.defaultValue;

  if (field.type === 'section') return null;

  if (field.type === 'boolean') {
    return (
      <Checkbox
        label="Ticked by default"
        checked={current === true}
        onChange={(e) => onUpdate({ defaultValue: e.target.checked })}
      />
    );
  }

  if (field.type === 'number') {
    return <DefaultNumberInput key={field.id} current={current} onUpdate={onUpdate} />;
  }

  const listed = field.type === 'select' && (!field.dataSource || field.dataSource.type === 'static');
  if (listed) {
    // Each value once: while an option is being typed it can spell another's,
    // and a list holding one value twice is refused by the control.
    const choices = (field.options || [])
      .filter((option, at, all) => option.value !== '' && all.findIndex((other) => other.value === option.value) === at)
      .map((option) => ({ value: option.value, label: option.label || option.value }));
    return (
      <Select
        label={LABEL}
        description={DESCRIPTION}
        placeholder="None"
        clearable
        data={choices}
        comboboxProps={{ withinPortal: true }}
        value={typeof current === 'string' && choices.some((choice) => choice.value === current) ? current : null}
        onChange={(value) => onUpdate({ defaultValue: value ?? undefined })}
      />
    );
  }

  return (
    <TextInput
      label={LABEL}
      description={DESCRIPTION}
      placeholder={field.type === 'date' ? 'e.g. 2026-01-31' : undefined}
      error={
        field.type === 'date' && typeof current === 'string' && !/^\d{4}-\d{2}-\d{2}$/.test(current)
          ? 'Write the date as year-month-day, such as 2026-01-31'
          : undefined
      }
      value={typeof current === 'string' ? current : ''}
      onChange={(e) => onUpdate({ defaultValue: e.target.value === '' ? undefined : e.target.value })}
    />
  );
}

/**
 * A number's default. What is in the box is kept as typed, because "-" and
 * "1." are on the way to a number and are not one yet; the default is saved
 * each time the box holds a number.
 */
function DefaultNumberInput({ current, onUpdate }: { current: unknown; onUpdate: (updates: Partial<FormField>) => void }) {
  const [typed, setTyped] = useState<string | number>(typeof current === 'number' ? current : '');
  return (
    <NumberInput
      label={LABEL}
      description={DESCRIPTION}
      value={typed}
      onChange={(value) => {
        setTyped(value);
        if (typeof value === 'number') onUpdate({ defaultValue: value });
        else if (value === '') onUpdate({ defaultValue: undefined });
      }}
    />
  );
}
