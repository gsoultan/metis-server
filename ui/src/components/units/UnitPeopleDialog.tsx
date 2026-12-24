import { ActionIcon, Badge, Button, Group, Modal, Select, Stack, Table, Text, Tooltip } from '@mantine/core';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import {
  personChoices,
  personName,
  positionOfMember,
  positionProblem,
  positionToSave,
  suggestedManager,
  unitPath,
  type PositionInput,
  type Unit,
  type UnitMember,
} from '../../domain/units';
import { useParticipants } from '../../hooks/useParticipants';
import { useEndPosition, useSetPosition, useUnitMembers } from '../../hooks/useUnits';
import { TableLoadingState } from '../state';
import { PositionFields } from './PositionFields';

interface UnitPeopleDialogProps {
  unit: Unit;
  units: readonly Unit[];
  canChange: boolean;
  onClose: () => void;
}

/** A position being added or changed: whose, and what it is set to. */
interface Draft {
  personId: string | null;
  position: PositionInput;
  existing: boolean;
}

/**
 * A unit's page: where it sits, and the people in it with the title each
 * holds here. Somebody whose main position is elsewhere is marked as holding
 * another position here.
 */
export function UnitPeopleDialog({ unit, units, canChange, onClose }: UnitPeopleDialogProps) {
  const { data: members = [], isLoading } = useUnitMembers(unit.id);
  const { data: peopleData } = useParticipants();
  const setPosition = useSetPosition();
  const endPosition = useEndPosition();
  const [draft, setDraft] = useState<Draft | null>(null);
  const people = (peopleData?.participants ?? []).filter((person) => person.active);
  const inside = units.filter((candidate) => candidate.parent_id === unit.id);

  const startNew = () =>
    setDraft({ personId: null, existing: false, position: { role: 'member', main: false, title: '' } });
  const startEdit = (member: UnitMember) =>
    setDraft({ personId: member.person.id, existing: true, position: positionOfMember(member) });
  const pickPerson = (personId: string | null) => {
    if (!draft) return;
    const manager = personId ? suggestedManager(unit.id, units, personId) : undefined;
    setDraft({ ...draft, personId, position: { ...draft.position, reports_to_id: draft.position.reports_to_id ?? manager?.id } });
  };
  const problem = draft?.personId ? positionProblem(draft.position, draft.personId) : null;

  return (
    <Modal opened onClose={onClose} radius="md" size="xl" title={<Text fw={700}>{unit.name}</Text>}>
      <Stack gap="md">
        <Group gap="xs">
          <Text size="sm" c="dimmed">{unitPath(unit.id, units)}</Text>
          {unit.kind && <Badge size="sm" variant="light" color="gray">{unit.kind}</Badge>}
        </Group>
        {inside.length > 0 && (
          <Text size="sm">Inside it: {inside.map((child) => child.name).join(', ')}</Text>
        )}

        {draft ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!draft.personId || problem) return;
              setPosition.mutate(
                { unitId: unit.id, personId: draft.personId, position: positionToSave(draft.position) },
                { onSuccess: () => setDraft(null) },
              );
            }}
          >
            <Stack gap="sm">
              <Select
                label="Person"
                placeholder="Choose a person"
                data={personChoices(people.map((p) => ({ id: p.id, username: p.username, display_name: p.display_name })))}
                value={draft.personId}
                onChange={pickPerson}
                disabled={draft.existing}
                searchable
                comboboxProps={{ withinPortal: true }}
              />
              <PositionFields
                value={draft.position}
                onChange={(position) => setDraft({ ...draft, position })}
                managers={personChoices(
                  people.map((p) => ({ id: p.id, username: p.username, display_name: p.display_name })),
                  draft.personId ?? undefined,
                )}
              />
              {problem && <Text size="xs" c="red">{problem}</Text>}
              <Group justify="flex-end">
                <Button variant="default" onClick={() => setDraft(null)}>Cancel</Button>
                <Button type="submit" loading={setPosition.isPending} disabled={!draft.personId || !!problem}>
                  Save position
                </Button>
              </Group>
            </Stack>
          </form>
        ) : (
          canChange && (
            <Group justify="flex-end">
              <Button size="compact-sm" variant="light" leftSection={<Plus size={14} />} onClick={startNew}>
                Add a person
              </Button>
            </Group>
          )
        )}

        {isLoading && <TableLoadingState columns={4} />}
        {!isLoading && members.length === 0 && <Text size="sm" c="dimmed">Nobody holds a position here yet.</Text>}
        {members.length > 0 && (
          <Table verticalSpacing="xs">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Person</Table.Th>
                <Table.Th>Title here</Table.Th>
                <Table.Th>Reports to</Table.Th>
                <Table.Th ta="right">Actions</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {members.map((member) => (
                <Table.Tr key={member.person.id}>
                  <Table.Td>
                    <Group gap={6} wrap="nowrap">
                      <Text size="sm" fw={600}>{personName(member.person)}</Text>
                      {member.role === 'head' && <Badge size="xs" variant="light" color="indigo">Head</Badge>}
                      {!member.main && <Badge size="xs" variant="light" color="gray">Other position</Badge>}
                      {!member.held && <Badge size="xs" variant="light" color="orange">Ended</Badge>}
                    </Group>
                  </Table.Td>
                  <Table.Td><Text size="sm">{member.title || '—'}</Text></Table.Td>
                  <Table.Td><Text size="sm">{personName(member.reports_to) || '—'}</Text></Table.Td>
                  <Table.Td>
                    {canChange && (
                      <Group justify="flex-end" gap="xs" wrap="nowrap">
                        <Tooltip label="Change the position">
                          <ActionIcon variant="subtle" aria-label={`Change ${personName(member.person)}'s position`} onClick={() => startEdit(member)}>
                            <Pencil size={14} />
                          </ActionIcon>
                        </Tooltip>
                        <Tooltip label="Take them out of the unit">
                          <ActionIcon
                            variant="subtle"
                            color="red"
                            aria-label={`Take ${personName(member.person)} out of ${unit.name}`}
                            loading={endPosition.isPending}
                            onClick={() => endPosition.mutate({ unitId: unit.id, personId: member.person.id })}
                          >
                            <Trash2 size={14} />
                          </ActionIcon>
                        </Tooltip>
                      </Group>
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Stack>
    </Modal>
  );
}
