import { MultiSelect, SegmentedControl, Select, Stack, type ComboboxItem } from '@mantine/core';
import type { ReactNode } from 'react';

import { groupOptions, peopleOptions } from '../../domain/assignmentDirectory';
import {
  newPeopleMatch,
  PEOPLE_MATCH_PROPERTY,
  peopleMatchOf,
  peopleMatchUpdate,
  type PersonField,
} from '../../domain/personFields';
import { useParticipantGroups, useParticipants } from '../../hooks/useParticipants';
import { usePersonFields } from '../../hooks/usePersonFields';
import { asText, asTextList, type BPMNNodeData } from '../../types/bpmn';
import type { NodeConfigProps } from '../PropertyPanel';
import { PeopleMatchFields } from './PeopleMatchSettings';
import { PropertySection } from './PropertySection';

/**
 * Who does a step that asks a person: one person, or people and teams one of
 * whom takes it.
 *
 * Shared by the user step and the manual step, because the server holds both to
 * one rule — a step that names nobody is only an administrator's or an
 * operator's to take — so both need the same way to name somebody. The manual
 * step had a line of free text instead, which the engine never read.
 *
 * Split in two: this part reads the project's People and People groups, and
 * AssignmentFields draws the fields from what it is given.
 *
 * People, not the organization's Users: Users run the platform, and People
 * are who a process gives work to. A name the step already carries that is
 * not in the directory stays listed, marked as such, so it is not lost.
 */
export function AssignmentSettings({
  data,
  onUpdate,
  children,
  allowMatch = false,
}: Pick<NodeConfigProps, 'data' | 'onUpdate'> & {
  children?: ReactNode;
  /** Whether the step can be offered to the people whose details match: user steps only, as the engine has it. */
  allowMatch?: boolean;
}) {
  const { data: participantsData } = useParticipants();
  const { data: groupsData } = useParticipantGroups();
  const { data: personFields = [], isLoading: fieldsLoading } = usePersonFields();

  const people = peopleOptions(participantsData?.participants ?? [], [
    asText(data.assignee),
    ...asTextList(data.candidateUsers),
  ]);
  const match = allowMatch ? peopleMatchOf(data[PEOPLE_MATCH_PROPERTY]) : undefined;
  const teams = groupOptions(groupsData?.groups ?? [], [
    ...asTextList(data.candidateGroups),
    ...(match?.fallback_group ? [match.fallback_group] : []),
  ]);

  return (
    <PropertySection
      title="Who does this"
      hint="Give it to one person, or offer it to several and let one take it."
    >
      <AssignmentFields
        data={data}
        onUpdate={onUpdate}
        people={people}
        teams={teams}
        personFields={allowMatch ? personFields : undefined}
        fieldsLoading={fieldsLoading}
      />
      {children}
    </PropertySection>
  );
}

type AssignmentMode = 'direct' | 'pool' | 'match';

/**
 * How the step names who does it, read from what it names.
 *
 * Derived on every render rather than held in state, so the fields show what
 * the step names even when that changed somewhere else — in expert mode's raw
 * settings, say, where a held choice stayed on "One person" and hid the teams
 * just given to the step.
 */
function assignmentModeOf(data: BPMNNodeData, allowMatch: boolean): AssignmentMode {
  if (allowMatch && peopleMatchOf(data[PEOPLE_MATCH_PROPERTY])) return 'match';
  if (asText(data.assignee)) return 'direct';
  if (asTextList(data.candidateUsers).length > 0 || asTextList(data.candidateGroups).length > 0) return 'pool';
  return asText(data.assignmentMode) === 'pool' ? 'pool' : 'direct';
}

interface AssignmentFieldsProps extends Pick<NodeConfigProps, 'data' | 'onUpdate'> {
  /** Who the step can be given to, as the pickers list them. */
  people: ComboboxItem[];
  teams: ComboboxItem[];
  /** The project's person fields, when the step can be offered to the people who match. */
  personFields?: readonly PersonField[];
  fieldsLoading?: boolean;
}

/**
 * The fields themselves. Choosing one way forgets the other, so a step never
 * names a person and a team at once without its author seeing both. Each list
 * says which way it belongs to, so emptying it does not flip the choice back.
 */
export function AssignmentFields({ data, onUpdate, people, teams, personFields, fieldsLoading }: AssignmentFieldsProps) {
  const allowMatch = personFields !== undefined;
  const mode = assignmentModeOf(data, allowMatch);
  const match = peopleMatchOf(data[PEOPLE_MATCH_PROPERTY]);
  // Leaving "People who match" forgets the rule, as the other ways forget each other.
  const noMatch = allowMatch && match ? peopleMatchUpdate(undefined) : {};

  return (
    <>
      <SegmentedControl
        aria-label="Who is asked"
        fullWidth
        value={mode}
        onChange={(val) => {
          if (val === 'direct') {
            onUpdate({ assignmentMode: 'direct', candidateUsers: [], candidateGroups: [], ...noMatch });
          } else if (val === 'match') {
            onUpdate({
              assignmentMode: 'match',
              assignee: '',
              candidateUsers: [],
              candidateGroups: [],
              ...peopleMatchUpdate(match ?? newPeopleMatch(personFields ?? [])),
            });
          } else {
            onUpdate({ assignmentMode: 'pool', assignee: '', ...noMatch });
          }
        }}
        data={[
          { label: 'One person', value: 'direct' },
          { label: 'Anyone from a group', value: 'pool' },
          ...(allowMatch ? [{ label: 'People who match', value: 'match' }] : []),
        ]}
      />

      {mode === 'match' ? (
        <PeopleMatchFields
          match={match ?? newPeopleMatch(personFields ?? [])}
          onChange={(next) => onUpdate(peopleMatchUpdate(next))}
          fields={personFields ?? []}
          fieldsLoading={fieldsLoading}
          people={people}
          teams={teams}
        />
      ) : mode === 'direct' ? (
        <Select
          label="Assign to"
          placeholder="Choose a person from this project's People"
          description="It appears in their list and nobody else's."
          data={people}
          value={asText(data.assignee)}
          onChange={(val) => onUpdate({ assignee: val || '' })}
          searchable
          clearable
        />
      ) : (
        <Stack gap="sm">
          <MultiSelect
            label="These people"
            placeholder="Anyone in particular"
            data={people}
            value={asTextList(data.candidateUsers)}
            onChange={(val) => onUpdate({ assignmentMode: 'pool', candidateUsers: val })}
            searchable
            clearable
          />
          <MultiSelect
            label="Or anyone in these teams"
            placeholder="e.g. finance"
            description="It waits in a shared list until one of them takes it."
            data={teams}
            value={asTextList(data.candidateGroups)}
            onChange={(val) => onUpdate({ assignmentMode: 'pool', candidateGroups: val })}
            searchable
            clearable
          />
        </Stack>
      )}
    </>
  );
}
