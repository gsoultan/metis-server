import { ActionIcon, Box, Button, Group, Menu, Stack, Text, TextInput } from '@mantine/core';
import { ChevronDown, Plus, Table2, X } from 'lucide-react';

import { decisionColumns, optionsFromValues } from '../../domain/formFieldChoices';
import type { FormField } from '../FormBuilder';
import { useAvailableData } from '../properties/AvailableData';
import { isPlaceholderName } from './fieldKinds';
import classes from './FormBuilder.module.css';

/**
 * A dropdown's choices: what the person reads, and what is saved.
 *
 * Where the diagram asks a decision table, any of its columns can fill the
 * list in one pick, so the saved values are the ones the table tests for.
 */
export function FieldChoices({ field, onUpdate }: { field: FormField; onUpdate: (updates: Partial<FormField>) => void }) {
  const { decisions } = useAvailableData();
  const columns = decisionColumns(decisions);
  const options = field.options || [];

  const setOption = (at: number, change: Partial<{ value: string; label: string }>) => {
    const next = [...options];
    next[at] = { ...next[at], ...change };
    onUpdate({ options: next });
  };

  return (
    <Stack gap={10}>
      <Group justify="space-between" align="flex-end" wrap="nowrap">
        <Box>
          <Text size="sm" fw={500}>Choices</Text>
          <Text size="xs" c="dimmed">What the person picks from.</Text>
        </Box>
        {columns.length > 0 && (
          <Menu position="bottom-end" withinPortal shadow="md" width={280}>
            <Menu.Target>
              <Button size="xs" variant="light" style={{ flexShrink: 0 }} leftSection={<Table2 size={14} />} rightSection={<ChevronDown size={12} />}>
                From a table
              </Button>
            </Menu.Target>
            <Menu.Dropdown>
              {[...new Set(columns.map((column) => column.decisionName))].map((table) => (
                <Box key={table}>
                  <Menu.Label>{table}</Menu.Label>
                  {columns
                    .filter((column) => column.decisionName === table)
                    .map((column) => (
                      <Menu.Item
                        key={`${column.decisionKey}/${column.name}`}
                        onClick={() =>
                          onUpdate({
                            options: optionsFromValues(column.values, options),
                            // A new field takes the name the table reads, so it
                            // reaches the table without being renamed by hand.
                            ...(isPlaceholderName(field.id) ? { id: column.name } : {}),
                            defaultValue: undefined,
                          })
                        }
                      >
                        <Text size="sm">{column.label}</Text>
                        <Text size="xs" c="dimmed" truncate>
                          {column.values.join(', ')}
                        </Text>
                      </Menu.Item>
                    ))}
                </Box>
              ))}
            </Menu.Dropdown>
          </Menu>
        )}
      </Group>

      {options.length === 0 ? (
        <Text size="xs" c="dimmed">No choices yet.</Text>
      ) : (
        <div className={classes.choices}>
          <span className={classes.choicesHeading}>Shown as</span>
          <span className={classes.choicesHeading}>Saved as</span>
          <span />
          {options.map((option, at) => (
            <Choice
              key={at}
              option={option}
              number={at + 1}
              onChange={(change) => setOption(at, change)}
              onRemove={() => onUpdate({ options: options.filter((_, index) => index !== at) })}
            />
          ))}
        </div>
      )}

      <Group>
        <Button
          size="xs"
          variant="subtle"
          leftSection={<Plus size={14} />}
          onClick={() => onUpdate({ options: [...options, { value: '', label: '' }] })}
        >
          Add a choice
        </Button>
      </Group>
    </Stack>
  );
}

function Choice({
  option,
  number,
  onChange,
  onRemove,
}: {
  option: { value: string; label: string };
  number: number;
  onChange: (change: Partial<{ value: string; label: string }>) => void;
  onRemove: () => void;
}) {
  return (
    <>
      <TextInput
        aria-label={`Choice ${number}, shown as`}
        size="sm"
        placeholder="Finance"
        value={option.label}
        onChange={(e) => onChange({ label: e.target.value })}
      />
      <TextInput
        aria-label={`Choice ${number}, saved as`}
        size="sm"
        placeholder="finance"
        value={option.value}
        onChange={(e) => onChange({ value: e.target.value })}
        styles={{ input: { fontFamily: 'var(--mantine-font-family-monospace)' } }}
      />
      <ActionIcon variant="subtle" color="gray" aria-label={`Remove choice ${number}`} onClick={onRemove}>
        <X size={14} />
      </ActionIcon>
    </>
  );
}
