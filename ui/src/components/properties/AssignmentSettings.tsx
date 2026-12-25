import { Button, Group, SegmentedControl, Stack, Switch, Text, type ComboboxItem } from '@mantine/core';
import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';

import { groupOptions, peopleOptions } from '../../domain/assignmentDirectory';
import { describeWhere, MAX_MATCH_CONDITIONS, type MatchCondition, type PersonField } from '../../domain/personFields';
import {
  MATCH_GROUP,
  namesOnePerson,
  newFilter,
  savedAs,
  whoOf,
  whoUpdate,
  withBuiltinFields,
  type FilterKind,
} from '../../domain/whoDoesThis';
import { useParticipantGroups, useParticipants } from '../../hooks/useParticipants';
import { usePersonFields } from '../../hooks/usePersonFields';
import { unitKinds } from '../../domain/units';
import { useUnits, useWorkRoles } from '../../hooks/useUnits';
import { asText, asTextList } from '../../types/bpmn';
import type { NodeConfigProps } from '../PropertyPanel';
import { FilterRow } from './FilterRow';
import { MatchOptions, PeopleMatchFields } from './PeopleMatchSettings';
import { PropertySection } from './PropertySection';
import { RulesEditorButton } from './RulesEditor';

/**
 * Who does a step that asks a person: one list of filters a person must all
 * pass.
 *
 * Shared by the user step and the manual step, because the server holds both to
 * one rule: a step that names nobody is only an administrator's or an
 * operator's to take. A manual step can only name people and units, which
 * BPMN keeps; a user step can filter by anything People knows.
 *
 * Split in two: this part reads the project's People, units and roles, and
 * AssignmentFields draws the filters from what it is given.
 */
export function AssignmentSettings({
  data,
  onUpdate,
  children,
  allowMatch = false,
}: Pick<NodeConfigProps, 'data' | 'onUpdate'> & {
  children?: ReactNode;
  /** Whether the step can filter by People's details: user steps only, as the engine has it. */
  allowMatch?: boolean;
}) {
  const { data: participantsData } = useParticipants();
  const { data: groupsData } = useParticipantGroups();
  const { data: personFields = [] } = usePersonFields();
  const { data: workRoles = [] } = useWorkRoles();
  const { data: orgUnits = [] } = useUnits();
  const who = whoOf(data, allowMatch);

  const people = peopleOptions(
    participantsData?.participants ?? [],
    [asText(data.assignee), ...asTextList(data.candidateUsers), ...who.filters.filter((f) => f.field === 'username').flatMap((f) => f.values ?? [])],
    true,
  );
  const units = groupOptions(groupsData?.groups ?? [], [
    ...asTextList(data.candidateGroups),
    ...who.filters.filter((f) => f.field === MATCH_GROUP).flatMap((f) => f.values ?? []),
    ...(who.match?.fallback_group ? [who.match.fallback_group] : []),
  ]);
  const roles = workRoles.map((role) => ({ value: role.name, label: role.name }));

  return (
    <PropertySection title="Who does this" hint="Filters that find the people who may do it. One of them takes it.">
      <AssignmentFields
        data={data}
        onUpdate={onUpdate}
        people={people}
        teams={units}
        roles={roles}
        unitKinds={unitKinds(orgUnits)}
        personFields={allowMatch ? personFields : undefined}
      />
      {children}
    </PropertySection>
  );
}

interface AssignmentFieldsProps extends Pick<NodeConfigProps, 'data' | 'onUpdate'> {
  /** Who and which units the step can name, as the pickers list them. */
  people: ComboboxItem[];
  teams: ComboboxItem[];
  roles?: ComboboxItem[];
  /** The kinds of unit a head of the starter's unit can be looked for at. */
  unitKinds?: string[];
  /** The project's person fields, when the step can filter by People's details. */
  personFields?: readonly PersonField[];
}

/**
 * The filters themselves, derived from the step's settings on every render
 * rather than held in state, so they show what the step names even when it
 * changed somewhere else, such as expert mode's raw settings.
 */
export function AssignmentFields({ data, onUpdate, people, teams, roles = [], unitKinds: kindsOfUnit = [], personFields }: AssignmentFieldsProps) {
  const allowMatch = personFields !== undefined;
  const fields = personFields ?? [];
  const who = whoOf(data, allowMatch);
  const kinds: FilterKind[] = allowMatch ? ['person', 'unit', 'roles', 'field'] : ['person', 'unit'];
  const save = (filters = who.filters, direct = who.direct, any = who.any) =>
    onUpdate(whoUpdate(filters, direct, who.match, allowMatch, any));

  if (who.advanced && who.match) {
    return (
      <PeopleMatchFields
        match={who.match}
        onChange={(next) => onUpdate({ people_match: next })}
        fields={withBuiltinFields(fields)}
        people={people}
        teams={teams}
      />
    );
  }

  const used = new Set(who.filters.map((filter) => filter.field));
  const nextKind: FilterKind = !used.has('username') ? 'person' : !used.has(MATCH_GROUP) ? 'unit' : allowMatch ? 'field' : 'person';

  return (
    <Stack gap="sm">
      {allowMatch && who.filters.length > 1 && (
        <SegmentedControl
          size="xs"
          aria-label="How the filters combine"
          value={who.any ? 'any' : 'all'}
          onChange={(value) => save(who.filters, who.direct, value === 'any')}
          data={[
            { value: 'all', label: 'Match all filters' },
            { value: 'any', label: 'Match any filter' },
          ]}
        />
      )}

      {who.filters.map((filter, index) => (
        <FilterRow
          key={index}
          index={index}
          filter={filter}
          kinds={kinds}
          fields={fields}
          people={people}
          units={teams}
          roles={roles}
          unitKinds={kindsOfUnit}
          onChange={(next) => save(who.filters.map((current, i) => (i === index ? next : current)))}
          onRemove={() => save(who.filters.filter((_, i) => i !== index))}
        />
      ))}

      <Group justify="space-between">
        <Button
          size="compact-xs"
          variant="light"
          leftSection={<Plus size={12} />}
          onClick={() => save([...who.filters, newFilter(nextKind, fields)])}
          disabled={who.filters.length >= MAX_MATCH_CONDITIONS || (!allowMatch && who.filters.length >= 2)}
        >
          Add a filter
        </Button>
        {who.filters.length > 1 && (
          <Text size="xs" c="dimmed">{who.any ? 'Anyone who passes one filter may take it.' : 'A person must pass every filter.'}</Text>
        )}
      </Group>

      {namesOnePerson(who.filters) && (
        <Switch
          label="Give it straight to them"
          description="Off: it waits in their list until they claim it."
          checked={who.direct}
          onChange={(event) => save(who.filters, event.currentTarget.checked)}
        />
      )}

      <Text size="sm" c="dimmed">
        {who.match && who.filters.length > 0
          ? `Offered to: ${offeredTo(who.filters, withBuiltinFields(fields), who.any, who.match.team)}.`
          : savedAs(who.filters, who.direct, who.any)}
      </Text>

      {allowMatch && (
        <RulesEditorButton
          match={who.match ?? { where: who.filters }}
          onChange={(next) => onUpdate({ assignee: '', candidateUsers: [], candidateGroups: [], people_match: next })}
          fields={withBuiltinFields(fields)}
          people={people}
          label="Different people for different requests…"
        />
      )}

      {who.match && <MatchOptions match={who.match} onChange={(next) => onUpdate({ people_match: next })} teams={teams} />}
    </Stack>
  );
}

/** Who the filters offer the step to, in words: every filter, or any one of them. */
function offeredTo(filters: MatchCondition[], fields: PersonField[], any: boolean, team?: string): string {
  if (!any) return describeWhere(filters, fields, team);
  const each = filters.map((filter) => describeWhere([filter], fields)).join(', or ');
  return team ? `${each}, in ${team}` : each;
}
