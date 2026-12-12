import { ActionIcon, Group, MultiSelect, Paper, Select, Stack, TagsInput, Text, TextInput, type ComboboxItem } from '@mantine/core';
import { Trash2 } from 'lucide-react';

import {
  conditionFor,
  conditionProblem,
  kindOf,
  MATCH_OP_LABELS,
  MAX_MATCH_LEVELS,
  opsFor,
  withOp,
  type MatchCondition,
  type PersonField,
} from '../../domain/personFields';

/** One condition on the person: a field, a test, and what it is tested against. */
export interface ConditionRowProps {
  index: number;
  condition: MatchCondition;
  fields: readonly PersonField[];
  fieldOptions: ComboboxItem[];
  people: ComboboxItem[];
  onChange: (condition: MatchCondition) => void;
  onRemove: () => void;
}

export function ConditionRow({ index, condition, fields, fieldOptions, people, onChange, onRemove }: ConditionRowProps) {
  const kind = kindOf(condition.field, fields) ?? 'text';
  const field = fields.find((candidate) => candidate.key === condition.field);
  const options = field?.options ?? [];
  const problem = conditionProblem(condition, fields);
  const known = fieldOptions.some((option) => option.value === condition.field);
  const fieldData = known ? fieldOptions : [...fieldOptions, { value: condition.field, label: `${condition.field} (not defined)` }];
  const number = index + 1;

  return (
    <Paper withBorder p="sm" radius="md">
      <Stack gap="xs">
        <Group gap="xs" wrap="nowrap" align="center">
          <Select
            aria-label={`Field of condition ${number}`}
            data={fieldData}
            value={condition.field}
            onChange={(value) => value && onChange(conditionFor(value, fields))}
            allowDeselect={false}
            searchable
            style={{ flex: 1 }}
          />
          <Select
            aria-label={`Test of condition ${number}`}
            data={opsFor(kind).map((op) => ({ value: op, label: MATCH_OP_LABELS[op] }))}
            value={condition.op}
            onChange={(value) => value && onChange(withOp(condition, value as MatchCondition['op']))}
            allowDeselect={false}
            style={{ flex: 1 }}
          />
          <ActionIcon variant="subtle" color="red" size="sm" aria-label={`Remove condition ${number}`} onClick={onRemove}>
            <Trash2 size={14} />
          </ActionIcon>
        </Group>

        {(condition.op === 'above' || condition.op === 'below' || condition.op === 'between') && (
          <Group gap="xs" wrap="nowrap" grow>
            <TextInput
              aria-label={condition.op === 'between' ? `From, condition ${number}` : `Number of condition ${number}`}
              placeholder="e.g. 100,000,000"
              inputMode="decimal"
              value={condition.value ?? ''}
              onChange={(event) => onChange({ ...condition, value: event.currentTarget.value })}
            />
            {condition.op === 'between' && (
              <TextInput
                aria-label={`To, condition ${number}`}
                placeholder="to"
                inputMode="decimal"
                value={condition.to ?? ''}
                onChange={(event) => onChange({ ...condition, to: event.currentTarget.value })}
              />
            )}
          </Group>
        )}

        {condition.op === 'from_variable' && (
          <TextInput
            aria-label={`Process value of condition ${number}`}
            description="The process value to compare with, like one a decision table writes"
            placeholder="e.g. hrLocation"
            value={condition.variable ?? ''}
            onChange={(event) => onChange({ ...condition, variable: event.currentTarget.value.trim() })}
          />
        )}

        {(condition.op === 'is' || condition.op === 'at_least') &&
          (kind === 'choice' ? (
            <Select
              aria-label={`Value of condition ${number}`}
              placeholder="Choose"
              data={options}
              value={condition.value ?? null}
              onChange={(value) => onChange({ ...condition, value: value ?? '' })}
              searchable
            />
          ) : kind === 'person' || kind === 'username' ? (
            <Select
              aria-label={`Value of condition ${number}`}
              placeholder="Choose a person"
              data={people}
              value={condition.value || null}
              onChange={(value) => onChange({ ...condition, value: value ?? '' })}
              searchable
            />
          ) : (
            <TextInput
              aria-label={`Value of condition ${number}`}
              placeholder="e.g. Jakarta"
              value={condition.value ?? ''}
              onChange={(event) => onChange({ ...condition, value: event.currentTarget.value })}
            />
          ))}

        {condition.op === 'one_of' &&
          (kind === 'choice' || kind === 'person' || kind === 'username' ? (
            <MultiSelect
              aria-label={`Values of condition ${number}`}
              placeholder="Choose one or more"
              data={kind === 'choice' ? options : people}
              value={condition.values ?? []}
              onChange={(values) => onChange({ ...condition, values })}
              searchable
            />
          ) : (
            <TagsInput
              aria-label={`Values of condition ${number}`}
              placeholder="Type a value and press Enter"
              value={condition.values ?? []}
              onChange={(values) => onChange({ ...condition, values })}
            />
          ))}

        {condition.op === 'same_as_starter' && (
          <Group gap="xs" wrap="nowrap" align="flex-end">
            <Select
              aria-label={`Starter's field for condition ${number}`}
              description="The starter's field it is compared with"
              data={fieldOptions}
              value={condition.starter_field || condition.field}
              onChange={(value) =>
                onChange({ ...condition, starter_field: value && value !== condition.field ? value : undefined })
              }
              allowDeselect={false}
              style={{ flex: 1 }}
            />
            {kindOf(condition.starter_field || condition.field, fields) === 'person' && (
              <Select
                aria-label={`Levels up for condition ${number}`}
                description="Levels up"
                data={Array.from({ length: MAX_MATCH_LEVELS }, (_, i) => ({
                  value: String(i + 1),
                  label: i === 0 ? 'Theirs' : i === 1 ? "Their manager's" : `${i + 1} up`,
                }))}
                value={String(condition.levels && condition.levels > 1 ? condition.levels : 1)}
                onChange={(value) => {
                  const levels = Number(value ?? '1');
                  onChange({ ...condition, levels: levels > 1 ? levels : undefined });
                }}
                allowDeselect={false}
                w={130}
              />
            )}
          </Group>
        )}

        {condition.op === 'same_as_person' && (
          <TextInput
            aria-label={`Process value of condition ${number}`}
            description="The process value that holds that person's username, like a form field's name"
            placeholder="e.g. requestedFor"
            value={condition.variable ?? ''}
            onChange={(event) => onChange({ ...condition, variable: event.currentTarget.value.trim() })}
          />
        )}

        {problem && <Text size="xs" c="red">{problem}</Text>}
      </Stack>
    </Paper>
  );
}
