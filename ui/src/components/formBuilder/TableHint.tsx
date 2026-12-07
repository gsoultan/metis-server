import { Badge, Box, Button, Group, Stack, Text } from '@mantine/core';
import { CircleCheck, Table2 } from 'lucide-react';

import { choiceDrift, columnsReading, offersExactly, optionsFromValues } from '../../domain/formFieldChoices';
import type { FormField } from '../FormBuilder';
import { useAvailableData } from '../properties/AvailableData';
import classes from './FormBuilder.module.css';

/** At most this many values are listed; the rest are counted. */
const SHOWN = 8;

/**
 * Says which decision table reads this field, and what it looks for.
 *
 * A table routes on the exact text it tests: a request with "Finance" where
 * the table checks for "finance" matches no line. So when a table reads the
 * field, its values are offered as the field's choices, a click away, and a
 * dropdown that has drifted from them says how.
 */
export function TableHint({ field, onUpdate }: { field: FormField; onUpdate: (updates: Partial<FormField>) => void }) {
  const { decisions } = useAvailableData();
  const columns = columnsReading(field.id, decisions);
  if (columns.length === 0) return null;

  // One table is enough to say what it looks for; where two read the same
  // name, the first is offered and both are named.
  const column = columns[0];
  const tables = [...new Set(columns.map((c) => c.decisionName))];
  const isList = field.type === 'select' && (!field.dataSource || field.dataSource.type === 'static');
  const inStep = isList && offersExactly(field.options, column.values);
  const drift = isList ? choiceDrift(field.options, column.values) : { missing: [], unknown: [] };

  const useValues = () =>
    onUpdate({
      type: 'select',
      dataSource: undefined,
      options: optionsFromValues(column.values, field.options),
      defaultValue: undefined,
    });

  return (
    <Box className={classes.tableHint}>
      <Stack gap={8}>
        <Group gap={8} wrap="nowrap" align="flex-start">
          <Table2 size={16} className={classes.tableHintTitle} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden />
          <Text size="sm" fw={600} className={classes.tableHintTitle}>
            A decision reads this answer
          </Text>
        </Group>
        <Text size="xs">
          <b>{tables.join(' and ')}</b> looks for{' '}
          {column.values.length === 1 ? 'one value' : `these ${column.values.length} values`} in its{' '}
          <b>{column.label}</b> column:
        </Text>
        <Group gap={6}>
          {column.values.slice(0, SHOWN).map((value) => (
            <Badge key={value} variant="default" radius="sm" size="md" tt="none" className={classes.chip}>
              {value}
            </Badge>
          ))}
          {column.values.length > SHOWN && (
            <Text size="xs" c="dimmed">
              and {column.values.length - SHOWN} more
            </Text>
          )}
        </Group>

        {inStep ? (
          <Group gap={6}>
            <CircleCheck size={14} color="var(--mantine-color-teal-6)" aria-hidden />
            <Text size="xs" c="dimmed">
              The choices match the table.
            </Text>
          </Group>
        ) : (
          <Stack gap={6}>
            {isList && (drift.missing.length > 0 || drift.unknown.length > 0) && (
              <Text size="xs" c="dimmed">
                {drift.missing.length > 0 && `Not offered yet: ${drift.missing.join(', ')}. `}
                {drift.unknown.length > 0 && `The table has no line for: ${drift.unknown.join(', ')}.`}
              </Text>
            )}
            <Group>
              <Button size="xs" variant={isList ? 'light' : 'filled'} color="indigo" leftSection={<Table2 size={14} />} onClick={useValues}>
                {isList ? 'Use the table’s values' : 'Make it a dropdown of these'}
              </Button>
            </Group>
          </Stack>
        )}
      </Stack>
    </Box>
  );
}
