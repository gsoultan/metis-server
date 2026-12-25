import { ActionIcon, Group, MultiSelect, Paper, Select, Stack, Text, TextInput, type ComboboxItem } from '@mantine/core';
import { Trash2 } from 'lucide-react';

import type { MatchCondition, PersonField } from '../../domain/personFields';
import {
  FILTER_KIND_LABELS,
  filterKindOf,
  filterProblem,
  newFilter,
  PERSON_TEST_LABELS,
  personFilter,
  personTestOf,
  UNIT_TEST_LABELS,
  unitFilter,
  withBuiltinFields,
  type FilterKind,
  type PersonTest,
  type UnitTest,
} from '../../domain/whoDoesThis';
import { ConditionRow } from './ConditionRow';

export interface FilterRowProps {
  index: number;
  filter: MatchCondition;
  /** The kinds of filter this step can use: a manual step only people and units. */
  kinds: FilterKind[];
  fields: readonly PersonField[];
  people: ComboboxItem[];
  units: ComboboxItem[];
  roles: ComboboxItem[];
  /** The kinds of unit, such as Division, a head of the starter's unit can be looked for at. */
  unitKinds?: string[];
  onChange: (filter: MatchCondition) => void;
  onRemove: () => void;
}

/**
 * One filter of "Who does this": what it tests (a person, a unit, roles or a
 * detail), how, and the values, any number of them. A detail (Title, Reports
 * to, the project's own fields) is edited as a condition on that field.
 */
export function FilterRow({ index, filter, kinds, fields, people, units, roles, unitKinds = [], onChange, onRemove }: FilterRowProps) {
  const kind = filterKindOf(filter);
  const number = index + 1;
  const kindSelect = (
    <Select
      aria-label={`What filter ${number} tests`}
      data={kinds.map((value) => ({ value, label: FILTER_KIND_LABELS[value] }))}
      value={kind}
      onChange={(value) => value && value !== kind && onChange(newFilter(value as FilterKind, fields))}
      allowDeselect={false}
      w={130}
    />
  );

  if (kind === 'field') {
    const all = withBuiltinFields(fields);
    return (
      <Stack gap={4}>
        {kinds.length > 1 && kindSelect}
        <ConditionRow
          index={index}
          condition={filter}
          fields={all}
          fieldOptions={all.map((field) => ({ value: field.key, label: field.label }))}
          people={people}
          onChange={onChange}
          onRemove={onRemove}
        />
      </Stack>
    );
  }

  const problem = filterProblem(filter);
  return (
    <Paper withBorder p="sm" radius="md">
      <Stack gap="xs">
        <Group gap="xs" wrap="nowrap" align="center">
          {kindSelect}
          <Select
            aria-label={`Test of filter ${number}`}
            data={testChoices(kind, kinds)}
            value={kind === 'person' ? personTestOf(filter) : kind === 'unit' ? filter.op : 'one_of'}
            onChange={(value) => {
              if (!value) return;
              if (kind === 'person') onChange(personFilter(value as PersonTest, filter));
              if (kind === 'unit') onChange(unitFilter(value as UnitTest, filter));
            }}
            allowDeselect={false}
            style={{ flex: 1 }}
          />
          <ActionIcon variant="subtle" color="red" size="sm" aria-label={`Remove filter ${number}`} onClick={onRemove}>
            <Trash2 size={14} />
          </ActionIcon>
        </Group>
        <FilterValues
          number={number}
          filter={filter}
          people={people}
          units={units}
          roles={roles}
          unitKinds={unitKinds}
          onChange={onChange}
        />
        {problem && <Text size="xs" c="red">{problem}</Text>}
      </Stack>
    </Paper>
  );
}

/** The tests a Person, Unit or Roles filter can make. A manual step names people and units only by list. */
function testChoices(kind: FilterKind, kinds: FilterKind[]): ComboboxItem[] {
  const listsOnly = !kinds.includes('field');
  if (kind === 'person') {
    const tests = listsOnly ? (['one_of'] as PersonTest[]) : (Object.keys(PERSON_TEST_LABELS) as PersonTest[]);
    return tests.map((value) => ({ value, label: PERSON_TEST_LABELS[value] }));
  }
  if (kind === 'unit') {
    const tests = listsOnly ? (['in'] as UnitTest[]) : (Object.keys(UNIT_TEST_LABELS) as UnitTest[]);
    return tests.map((value) => ({ value, label: UNIT_TEST_LABELS[value] }));
  }
  return [{ value: 'one_of', label: 'is any of' }];
}

interface FilterValuesProps {
  number: number;
  filter: MatchCondition;
  people: ComboboxItem[];
  units: ComboboxItem[];
  roles: ComboboxItem[];
  unitKinds: string[];
  onChange: (filter: MatchCondition) => void;
}

/** The choice that looks for the head of the starter's own unit, at no particular level. */
const OWN_UNIT = '__own_unit__';

/** What a filter is tested against: people, units or roles by name, or a process value. */
function FilterValues({ number, filter, people, units, roles, unitKinds, onChange }: FilterValuesProps) {
  if (filter.op === 'head_of_starters') {
    const current = filter.value?.trim() || OWN_UNIT;
    const kinds = current !== OWN_UNIT && !unitKinds.includes(current) ? [...unitKinds, current] : unitKinds;
    return (
      <Select
        aria-label={`Unit level of filter ${number}`}
        description="The starter's own unit, or the nearest unit of this kind above it"
        data={[{ value: OWN_UNIT, label: 'Their own unit' }, ...kinds.map((kind) => ({ value: kind, label: kind }))]}
        value={current}
        onChange={(value) => onChange({ ...filter, value: value && value !== OWN_UNIT ? value : undefined })}
        allowDeselect={false}
      />
    );
  }
  if (filter.op === 'same_as_person') {
    return (
      <TextInput
        aria-label={`Process value of filter ${number}`}
        description="The process value that holds the person's username, like a form field's name"
        placeholder="e.g. requestedFor"
        value={filter.variable ?? ''}
        onChange={(event) => onChange({ ...filter, variable: event.currentTarget.value.trim() })}
      />
    );
  }
  if (filter.op === 'head_of') {
    return (
      <Select
        aria-label={`Unit of filter ${number}`}
        placeholder="Choose a unit"
        data={units}
        value={filter.value || null}
        onChange={(value) => onChange({ ...filter, value: value ?? '' })}
        searchable
      />
    );
  }
  if (filter.op === 'same_as_starter') return null;
  const kind = filterKindOf(filter);
  const data = kind === 'person' ? people : kind === 'unit' ? units : roles;
  return (
    <MultiSelect
      aria-label={`Values of filter ${number}`}
      placeholder={kind === 'person' ? 'Search by name, username or email' : 'Choose one or more'}
      data={data}
      value={[...(filter.values ?? []), ...(filter.value ? [filter.value] : [])]}
      onChange={(values) => onChange({ ...filter, value: undefined, values })}
      searchable
      clearable
    />
  );
}
