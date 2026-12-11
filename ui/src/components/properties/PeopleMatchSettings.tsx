import {
  ActionIcon,
  Alert,
  Button,
  Group,
  MultiSelect,
  Paper,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  TagsInput,
  Text,
  TextInput,
  type ComboboxItem,
} from '@mantine/core';
import { Plus, Trash2 } from 'lucide-react';

import {
  conditionFor,
  conditionProblem,
  describeMatch,
  kindOf,
  MATCH_OP_LABELS,
  MATCH_USERNAME,
  MAX_MATCH_CONDITIONS,
  opsFor,
  withOp,
  type MatchCondition,
  type PeopleMatch,
  type PersonField,
  type StarterDetails,
} from '../../domain/personFields';

interface PeopleMatchFieldsProps {
  match: PeopleMatch;
  onChange: (match: PeopleMatch) => void;
  /** The facts the project keeps about its people. */
  fields: readonly PersonField[];
  /** Whether the fields are still loading, so "no fields" is not said too early. */
  fieldsLoading?: boolean;
  people: ComboboxItem[];
  teams: ComboboxItem[];
}

/**
 * "Offer it to the people who match": the conditions a person's details must
 * meet, read when the step is reached.
 *
 * The starter is left out and their details are read as they were at the
 * start unless the author says otherwise, which is what the engine does when
 * the rule does not say.
 */
export function PeopleMatchFields({ match, onChange, fields, fieldsLoading, people, teams }: PeopleMatchFieldsProps) {
  const fieldOptions: ComboboxItem[] = [
    ...fields.map((field) => ({ value: field.key, label: field.label })),
    { value: MATCH_USERNAME, label: 'Username' },
  ];
  const setCondition = (index: number, condition: MatchCondition) =>
    onChange({ ...match, where: match.where.map((current, i) => (i === index ? condition : current)) });
  const removeCondition = (index: number) => onChange({ ...match, where: match.where.filter((_, i) => i !== index) });
  const addCondition = () => {
    const used = new Set(match.where.map((condition) => condition.field));
    const next = fields.find((field) => !used.has(field.key))?.key ?? fields[0]?.key ?? MATCH_USERNAME;
    onChange({ ...match, where: [...match.where, conditionFor(next, fields)] });
  };

  return (
    <Stack gap="sm">
      {!fieldsLoading && fields.length === 0 && (
        <Alert color="gray" variant="light" p="xs">
          <Text size="sm">
            This project keeps no details about its people yet. Add fields like a department or a grade on the People
            page, then come back to match on them.
          </Text>
        </Alert>
      )}

      {match.where.map((condition, index) => (
        <ConditionRow
          key={index}
          index={index}
          condition={condition}
          fields={fields}
          fieldOptions={fieldOptions}
          people={people}
          onChange={(next) => setCondition(index, next)}
          onRemove={() => removeCondition(index)}
        />
      ))}

      <Group justify="space-between">
        <Button
          size="compact-xs"
          variant="light"
          leftSection={<Plus size={12} />}
          onClick={addCondition}
          disabled={match.where.length >= MAX_MATCH_CONDITIONS}
        >
          Add a condition
        </Button>
        {match.where.length > 1 && <Text size="xs" c="dimmed">A person must meet every condition.</Text>}
      </Group>

      <Text size="sm" c="dimmed">
        Offered to: {describeMatch(match, fields)}.
      </Text>

      <Stack gap={4}>
        <Text size="sm" fw={500}>The starter's details</Text>
        <SegmentedControl
          aria-label="Read the starter's details"
          fullWidth
          value={match.starter_details ?? 'at_start'}
          onChange={(value) => onChange({ ...match, starter_details: value as StarterDetails })}
          data={[
            { label: 'As they were at the start', value: 'at_start' },
            { label: 'As they are now', value: 'now' },
          ]}
        />
        <Text size="xs" c="dimmed">
          {(match.starter_details ?? 'at_start') === 'at_start'
            ? 'Somebody who moves department after starting a request keeps the approvers it started with.'
            : 'Read when this step is reached, so a move since the start changes who gets it.'}
        </Text>
      </Stack>

      <Switch
        label="The starter may get it too"
        description="Off: whoever started the run is never asked to approve their own request."
        checked={match.include_starter ?? false}
        onChange={(event) => onChange({ ...match, include_starter: event.currentTarget.checked })}
      />
      <Switch
        label="Leave out people who did an earlier step of this run"
        checked={match.exclude_deciders ?? false}
        onChange={(event) => onChange({ ...match, exclude_deciders: event.currentTarget.checked })}
      />
      <Select
        label="If nobody matches"
        placeholder="Operators take it"
        description="Also used when more than 200 people match. Without a team, the project's operators take it."
        data={teams}
        value={match.fallback_group || null}
        onChange={(value) => onChange({ ...match, fallback_group: value ?? '' })}
        searchable
        clearable
      />
    </Stack>
  );
}

interface ConditionRowProps {
  index: number;
  condition: MatchCondition;
  fields: readonly PersonField[];
  fieldOptions: ComboboxItem[];
  people: ComboboxItem[];
  onChange: (condition: MatchCondition) => void;
  onRemove: () => void;
}

function ConditionRow({ index, condition, fields, fieldOptions, people, onChange, onRemove }: ConditionRowProps) {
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
          <Select
            aria-label={`Starter's field for condition ${number}`}
            description="The starter's field it is compared with"
            data={fieldOptions}
            value={condition.starter_field || condition.field}
            onChange={(value) =>
              onChange({ ...condition, starter_field: value && value !== condition.field ? value : undefined })
            }
            allowDeselect={false}
          />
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
