import { Autocomplete, Badge, type AutocompleteProps } from '@mantine/core';
import { Variable as VariableIcon } from 'lucide-react';

import type { Variable } from '../../domain/dataFlow';
import { useAvailableData } from './AvailableData';
import classes from './ValuePicker.module.css';

interface ValuePickerProps {
  value: string;
  onChange: (value: string) => void;
  label?: React.ReactNode;
  'aria-label'?: string;
  description?: React.ReactNode;
  placeholder?: string;
  required?: boolean;
  size?: AutocompleteProps['size'];
  /** Offered instead of what reaches the step being edited. */
  variables?: Variable[];
}

/** Sample values, short enough to sit beside a name. */
function sampleText(value: unknown): string {
  if (value === undefined) return '';
  if (typeof value === 'string') return `"${value}"`;
  if (value === null) return 'empty';
  if (typeof value === 'object') return Array.isArray(value) ? `${value.length} items` : 'a record';
  return String(value);
}

/**
 * A field that names a value of the process.
 *
 * It lists what reaches this point, grouped by the step each value comes from,
 * with the sample value beside it. A name can still be typed, because an
 * expression (`price * quantity`) is as valid a source as a name, but the
 * common case is one click and no spelling.
 */
export function ValuePicker({ variables, placeholder = 'Choose a value', ...rest }: ValuePickerProps) {
  const available = useAvailableData().variables;
  const offered = variables ?? available;
  const byName = new Map(offered.map((variable) => [variable.name, variable]));

  const groups = new Map<string, string[]>();
  for (const variable of offered) {
    groups.set(variable.producedBy, [...(groups.get(variable.producedBy) ?? []), variable.name]);
  }

  return (
    <Autocomplete
      {...rest}
      placeholder={placeholder}
      data={[...groups].map(([group, items]) => ({ group: `From ${group}`, items }))}
      leftSection={<VariableIcon size={14} />}
      maxDropdownHeight={280}
      renderOption={({ option }) => {
        const variable = byName.get(option.value);
        return (
          <span className={classes.option}>
            <span className={classes.name}>{option.value}</span>
            {variable?.always === false && (
              <Badge size="xs" variant="light" color="orange" radius="sm">sometimes</Badge>
            )}
            {variable?.mayBeEmpty === true && (
              <Badge size="xs" variant="light" color="orange" radius="sm">may be empty</Badge>
            )}
            <span className={classes.sample}>{sampleText(variable?.sample)}</span>
          </span>
        );
      }}
    />
  );
}
