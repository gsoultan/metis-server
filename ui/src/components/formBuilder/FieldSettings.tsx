import { Autocomplete, Select, SimpleGrid, Stack, Switch, Group, TextInput } from '@mantine/core';

import { decisionColumns } from '../../domain/formFieldChoices';
import type { FormField } from '../FormBuilder';
import { useAvailableData } from '../properties/AvailableData';
import { DefaultValueInput } from './DefaultValueInput';
import { FieldChoices } from './FieldChoices';
import { FieldMoreOptions } from './FieldMoreOptions';
import { FIELD_KINDS } from './fieldKinds';
import { TableHint } from './TableHint';

/**
 * The grid answers to the card's own width: one column beside the diagram,
 * two when the settings are open in full screen.
 */
const TWO_UP = { base: 1, '440px': 2 };

interface FieldSettingsProps {
  field: FormField;
  onUpdate: (updates: Partial<FormField>) => void;
}

/** Everything about one field, the common settings first and the rest behind "More options". */
export function FieldSettings({ field, onUpdate }: FieldSettingsProps) {
  const { decisions } = useAvailableData();
  const isSection = field.type === 'section';
  const isBoolean = field.type === 'boolean';
  const fromList = field.type === 'select' && (!field.dataSource || field.dataSource.type === 'static');

  // The names the diagram's decision tables read, so a field that fills one is
  // named by picking it rather than by spelling it from memory.
  const seen = new Set<string>();
  const groups = new Map<string, string[]>();
  for (const column of decisionColumns(decisions)) {
    if (seen.has(column.name)) continue;
    seen.add(column.name);
    const group = `Read by ${column.decisionName}`;
    groups.set(group, [...(groups.get(group) ?? []), column.name]);
  }
  const suggestedNames = [...groups].map(([group, items]) => ({ group, items }));

  return (
    <Stack gap="lg">
      <TextInput
        label={isSection ? 'Heading' : 'Question'}
        description={isSection ? undefined : 'What the person reads above the box.'}
        placeholder={isSection ? 'e.g. About the purchase' : 'e.g. Your department'}
        value={field.label}
        onChange={(e) => onUpdate({ label: e.target.value })}
      />

      <SimpleGrid type="container" cols={TWO_UP} spacing="md" verticalSpacing="lg">
        <Autocomplete
          label="Name in the process"
          description="How later steps and decisions read the answer."
          placeholder="e.g. department"
          data={suggestedNames}
          value={field.id}
          onChange={(value) => onUpdate({ id: value })}
          comboboxProps={{ withinPortal: true }}
          styles={{ input: { fontFamily: 'var(--mantine-font-family-monospace)' } }}
        />
        <Select
          label="Show it as"
          description="The kind of answer it takes."
          data={FIELD_KINDS.map(({ value, label }) => ({ value, label }))}
          value={field.type}
          allowDeselect={false}
          comboboxProps={{ withinPortal: true }}
          // A default is of its field's kind: a text default left on
          // a number would be kept, unseen, and sent.
          onChange={(val) => val && val !== field.type && onUpdate({ type: val as FormField['type'], defaultValue: undefined })}
        />
      </SimpleGrid>

      {!isSection && <TableHint field={field} onUpdate={onUpdate} />}

      {fromList && <FieldChoices field={field} onUpdate={onUpdate} />}

      {!isSection && (
        <SimpleGrid type="container" cols={TWO_UP} spacing="md" verticalSpacing="lg">
          <TextInput
            label="Help text"
            description="A line under the question. Optional."
            placeholder="e.g. As it appears on your badge"
            value={field.description || ''}
            onChange={(e) => onUpdate({ description: e.target.value })}
          />
          {!isBoolean && (
            <TextInput
              label="Placeholder"
              description="Grey example text inside the empty box."
              placeholder="e.g. finance"
              value={field.placeholder || ''}
              onChange={(e) => onUpdate({ placeholder: e.target.value })}
            />
          )}
        </SimpleGrid>
      )}

      {!isSection && <DefaultValueInput field={field} onUpdate={onUpdate} />}

      {!isSection && (
        <Group gap="xl">
          <Switch
            label="Required"
            checked={!!field.required}
            onChange={(e) => onUpdate({ required: e.currentTarget.checked })}
          />
          <Switch
            label="Full width"
            checked={(field.gridSpan || 1) === 2}
            onChange={(e) => onUpdate({ gridSpan: e.currentTarget.checked ? 2 : 1 })}
          />
        </Group>
      )}

      {!isSection && <FieldMoreOptions field={field} onUpdate={onUpdate} />}
    </Stack>
  );
}
