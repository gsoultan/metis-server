import { Alert, Button, Group, Modal, Stack, TagsInput, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Info } from 'lucide-react';
import { useState } from 'react';

import type { Participant } from '../domain/participantImport';
import {
  MAX_TEAM_NAME_LENGTH,
  newTeams,
  teamsChanged,
  teamsSavedMessage,
  teamsToSave,
} from '../domain/participantTeams';
import { useParticipantGroups, useSetParticipantTeams } from '../hooks/useParticipants';

/**
 * Puts a person in teams and takes them out, by hand.
 *
 * A person can be in any number of teams; a step offered to any of them
 * reaches them. The list is saved whole, so what the dialog shows is what the
 * person is in afterwards. A team typed for the first time is created.
 */
export function ParticipantTeams({ person, onClose }: { person: Participant | null; onClose: () => void }) {
  // Keyed on the person, so opening it for somebody else starts from their teams.
  return person ? <TeamsDialog key={person.id} person={person} onClose={onClose} /> : null;
}

function TeamsDialog({ person, onClose }: { person: Participant; onClose: () => void }) {
  const before = person.groups ?? [];
  const [teams, setTeams] = useState<string[]>(before);
  const { data } = useParticipantGroups();
  const setParticipantTeams = useSetParticipantTeams();
  const existing = (data?.groups ?? []).map((group) => group.name);
  const name = person.display_name || person.username;
  const created = newTeams(teams, existing);

  const save = () => {
    setParticipantTeams.mutate(
      { id: person.id, teams: teamsToSave(teams) },
      {
        onSuccess: (change) => {
          notifications.show({
            title: 'Teams saved',
            message: teamsSavedMessage(name, change.groups, change.created),
            color: 'teal',
          });
          onClose();
        },
      },
    );
  };

  return (
    <Modal opened onClose={onClose} radius="md" title={<Text fw={700}>Teams for {name}</Text>}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <Stack gap="md">
          <Text size="sm">
            {name} gets every task a step offers to any of these teams. Pick from the project's teams, or type a new
            one and press Enter.
          </Text>
          <TagsInput
            label="Teams"
            placeholder={teams.length === 0 ? 'Not in a team' : 'Add a team'}
            data={existing}
            value={teams}
            onChange={setTeams}
            maxLength={MAX_TEAM_NAME_LENGTH}
            splitChars={[',', ';']}
            clearable
            data-autofocus
            comboboxProps={{ withinPortal: true }}
          />
          {created.length > 0 && (
            <Alert color="blue" variant="light" radius="md" icon={<Info size={16} />}>
              <Text size="sm">
                {created.length === 1
                  ? `${created[0]} is a new team. Saving creates it.`
                  : `${created.join(', ')} are new teams. Saving creates them.`}
              </Text>
            </Alert>
          )}
          <Text size="xs" c="dimmed">
            Tasks already in somebody's inbox stay where they are. A task waiting for a team is offered to whoever is in
            it when they look.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={setParticipantTeams.isPending} disabled={!teamsChanged(before, teams)}>
              Save teams
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
