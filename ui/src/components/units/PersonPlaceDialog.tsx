import { ActionIcon, Badge, Button, Divider, Group, Modal, MultiSelect, Select, Stack, Table, Text, Tooltip } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';

import type { Participant } from '../../domain/participantImport';
import {
  dayOf,
  parentChoices,
  personChoices,
  personName,
  positionOfMember,
  positionProblem,
  positionToSave,
  rolesToSave,
  suggestedManager,
  type PositionInput,
} from '../../domain/units';
import { useParticipants } from '../../hooks/useParticipants';
import { useEndPosition, useSetPersonRoles, useSetPosition, useUnits, useWorkRoles } from '../../hooks/useUnits';
import { PositionFields } from './PositionFields';

/** A position being added or changed: in which unit, and what it is set to. */
interface Draft {
  unitId: string | null;
  position: PositionInput;
  existing: boolean;
}

/** A person's positions and roles, opened from their row. */
export function PersonPlaceDialog({ person, onClose }: { person: Participant | null; onClose: () => void }) {
  // Keyed on the person, so opening it for somebody else starts from theirs.
  return person ? <PlaceDialog key={person.id} person={person} onClose={onClose} /> : null;
}

function PlaceDialog({ person, onClose }: { person: Participant; onClose: () => void }) {
  const { data: units = [] } = useUnits();
  const { data: roles = [] } = useWorkRoles();
  const { data: peopleData } = useParticipants();
  const setPosition = useSetPosition();
  const endPosition = useEndPosition();
  const setRoles = useSetPersonRoles();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [held, setHeld] = useState<string[]>(person.roles ?? []);
  const positions = person.positions ?? [];
  const name = person.display_name || person.username;
  const managers = personChoices(
    (peopleData?.participants ?? []).filter((p) => p.active).map((p) => ({ id: p.id, username: p.username, display_name: p.display_name })),
    person.id,
  );
  const taken = new Set(positions.map((position) => position.group_id));
  const unitChoices = parentChoices(null, units).filter((choice) => draft?.existing || !taken.has(choice.value));
  const problem = draft ? positionProblem(draft.position, person.id) : null;
  const rolesChanged = rolesToSave(held).join('\n') !== rolesToSave(person.roles ?? []).join('\n');

  const pickUnit = (unitId: string | null) => {
    if (!draft) return;
    const manager = unitId ? suggestedManager(unitId, units, person.id) : undefined;
    setDraft({ ...draft, unitId, position: { ...draft.position, reports_to_id: draft.position.reports_to_id ?? manager?.id } });
  };

  return (
    <Modal opened onClose={onClose} radius="md" size="xl" title={<Text fw={700}>Positions and roles of {name}</Text>}>
      <Stack gap="md">
        <Text size="sm">
          A position is a unit with the title {name} holds there and who they report to there. ★ marks the main one.
        </Text>

        {positions.length > 0 && (
          <Table verticalSpacing="xs">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Unit</Table.Th>
                <Table.Th>Title</Table.Th>
                <Table.Th>Reports to</Table.Th>
                <Table.Th>Until</Table.Th>
                <Table.Th ta="right">Actions</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {positions.map((position) => (
                <Table.Tr key={position.group_id}>
                  <Table.Td>
                    <Group gap={6} wrap="nowrap">
                      {position.main && <Star size={12} aria-label="Main position" />}
                      <Text size="sm" fw={600}>{position.group_name}</Text>
                      {position.head && <Badge size="xs" variant="light" color="indigo">Head</Badge>}
                      {!position.held && <Badge size="xs" variant="light" color="orange">Ended</Badge>}
                      {position.from_directory && (
                        <Tooltip label="The directory gave this position: its next sync moves or ends it">
                          <Badge size="xs" variant="outline" color="gray">From directory</Badge>
                        </Tooltip>
                      )}
                    </Group>
                  </Table.Td>
                  <Table.Td><Text size="sm">{position.title || '—'}</Text></Table.Td>
                  <Table.Td><Text size="sm">{personName(position.reports_to) || '—'}</Text></Table.Td>
                  <Table.Td><Text size="sm">{dayOf(position.valid_until) ?? '—'}</Text></Table.Td>
                  <Table.Td>
                    <Group justify="flex-end" gap="xs" wrap="nowrap">
                      <Tooltip label="Change the position">
                        <ActionIcon
                          variant="subtle"
                          aria-label={`Change the position in ${position.group_name}`}
                          onClick={() => setDraft({ unitId: position.group_id, existing: true, position: positionOfMember(position) })}
                        >
                          <Pencil size={14} />
                        </ActionIcon>
                      </Tooltip>
                      <Tooltip label="End the position now">
                        <ActionIcon
                          variant="subtle"
                          color="red"
                          aria-label={`Take ${name} out of ${position.group_name}`}
                          loading={endPosition.isPending}
                          onClick={() => endPosition.mutate({ unitId: position.group_id, personId: person.id })}
                        >
                          <Trash2 size={14} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
        {positions.length === 0 && !draft && <Text size="sm" c="dimmed">{name} holds no position yet.</Text>}

        {draft ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!draft.unitId || problem) return;
              setPosition.mutate(
                { unitId: draft.unitId, personId: person.id, position: positionToSave(draft.position) },
                { onSuccess: () => setDraft(null) },
              );
            }}
          >
            <Stack gap="sm">
              <Select
                label="Unit"
                placeholder="Choose a unit"
                data={unitChoices}
                value={draft.unitId}
                onChange={pickUnit}
                disabled={draft.existing}
                searchable
                comboboxProps={{ withinPortal: true }}
              />
              <PositionFields value={draft.position} onChange={(position) => setDraft({ ...draft, position })} managers={managers} />
              {problem && <Text size="xs" c="red">{problem}</Text>}
              <Group justify="flex-end">
                <Button variant="default" onClick={() => setDraft(null)}>Cancel</Button>
                <Button type="submit" loading={setPosition.isPending} disabled={!draft.unitId || !!problem}>
                  Save position
                </Button>
              </Group>
            </Stack>
          </form>
        ) : (
          <Group>
            <Button
              size="compact-sm"
              variant="light"
              leftSection={<Plus size={14} />}
              onClick={() => setDraft({ unitId: null, existing: false, position: { role: 'member', main: positions.length === 0, title: '' } })}
            >
              Add a position
            </Button>
          </Group>
        )}

        <Divider />
        <MultiSelect
          label="Roles"
          description="The work they can be given as, in any unit, such as Approver. Roles grant no access. Make them under Roles."
          placeholder={held.length === 0 ? 'No roles' : 'Add a role'}
          data={[...new Set([...roles.map((role) => role.name), ...held])]}
          value={held}
          onChange={setHeld}
          searchable
          clearable
          comboboxProps={{ withinPortal: true }}
        />
        {(person.directory_roles ?? []).length > 0 && (
          <Text size="xs" c="dimmed">
            From the directory: {(person.directory_roles ?? []).join(', ')}. Its next sync gives these back if taken away here.
          </Text>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>Close</Button>
          <Button
            disabled={!rolesChanged}
            loading={setRoles.isPending}
            onClick={() =>
              setRoles.mutate(
                { personId: person.id, roles: rolesToSave(held) },
                { onSuccess: () => notifications.show({ title: 'Roles saved', message: `${name}'s roles are saved.`, color: 'teal' }) },
              )
            }
          >
            Save roles
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
