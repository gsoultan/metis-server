import { Group, Select, Stack, Switch, TextInput } from '@mantine/core';
import { DateInput } from '@mantine/dates';

import { dayOf, MAX_TITLE_LENGTH, timeOfDay, type PositionInput } from '../../domain/units';

interface PositionFieldsProps {
  value: PositionInput;
  onChange: (value: PositionInput) => void;
  /** Who they can report to, by id; the person themselves is left out by the caller. */
  managers: { value: string; label: string }[];
}

/**
 * The fields of one position: the title held there, who they report to
 * there, whether they head the unit, when it starts and ends, and whether it
 * is their main one. Shared by a unit's people and a person's positions, so
 * a position reads the same from either side.
 */
export function PositionFields({ value, onChange, managers }: PositionFieldsProps) {
  return (
    <Stack gap="sm">
      <TextInput
        label="Title"
        placeholder="e.g. Accountant"
        value={value.title ?? ''}
        onChange={(event) => onChange({ ...value, title: event.currentTarget.value })}
        maxLength={MAX_TITLE_LENGTH}
      />
      <Select
        label="Reports to"
        placeholder="Nobody"
        description="Their manager in this position. A step can send work to the starter's manager."
        data={managers}
        value={value.reports_to_id ?? null}
        onChange={(id) => onChange({ ...value, reports_to_id: id ?? undefined })}
        searchable
        clearable
        comboboxProps={{ withinPortal: true }}
      />
      <Group grow align="flex-start">
        <DateInput
          label="From"
          placeholder="Already"
          value={dayOf(value.valid_from)}
          onChange={(day: string | Date | null) => onChange({ ...value, valid_from: timeOfDay(day) })}
          clearable
        />
        <DateInput
          label="Until"
          placeholder="No end"
          description="For an acting role."
          value={dayOf(value.valid_until)}
          onChange={(day: string | Date | null) => onChange({ ...value, valid_until: timeOfDay(day) })}
          clearable
        />
      </Group>
      <Switch
        label="Head of the unit"
        checked={value.role === 'head'}
        onChange={(event) => onChange({ ...value, role: event.currentTarget.checked ? 'head' : 'member' })}
      />
      <Switch
        label="Their main position"
        description="The one that says the starter's unit and manager. A person has one."
        checked={value.main}
        onChange={(event) => onChange({ ...value, main: event.currentTarget.checked })}
      />
    </Stack>
  );
}
