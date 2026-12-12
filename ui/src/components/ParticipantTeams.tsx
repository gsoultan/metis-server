import { Alert, Button, Group, Modal, Radio, Stack, TagsInput, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Info } from 'lucide-react';
import { useState } from 'react';

import { activationReady, heldWorkToSend, type HeldWorkChoice } from '../domain/participantActivation';
import type { Participant } from '../domain/participantImport';
import {
  MAX_TEAM_NAME_LENGTH,
  newTeams,
  teamsChanged,
  teamsSavedMessage,
  teamsLeft,
  teamsToSave,
  teamWorkMessage,
} from '../domain/participantTeams';
import { useParticipantGroups, useSetParticipantTeams } from '../hooks/useParticipants';
import { ReasonField } from './inbox/ReasonField';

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
  const left = teamsLeft(before, teams);
  // What happens to the tasks they hold that came to them through a team they
  // leave. Left alone they stay with them, as they always did.
  const [work, setWork] = useState<HeldWorkChoice>({ do: 'keep', to: null, reason: '' });
  // Nothing held is counted before saving, so a move is treated as moving one.
  const ready = left.length === 0 || activationReady(work, 1);

  const save = () => {
    setParticipantTeams.mutate(
      { id: person.id, teams: teamsToSave(teams), work: left.length > 0 ? heldWorkToSend(work, 1) : undefined },
      {
        onSuccess: (change) => {
          const moved = teamWorkMessage(change.teamWork);
          notifications.show({
            title: 'Teams saved',
            message: [teamsSavedMessage(name, change.groups, change.created), moved].filter(Boolean).join(' '),
            color: change.teamWork?.kept?.length ? 'yellow' : 'teal',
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
          {left.length > 0 && (
            <Radio.Group
              label={`Tasks they hold through ${left.join(', ')}`}
              value={work.do}
              onChange={(value) => setWork((w) => ({ ...w, do: value as HeldWorkChoice['do'] }))}
            >
              <Stack gap="xs" mt="xs">
                <Radio
                  value="offer_again"
                  label="Offer them again"
                  description="Each goes to whoever its step's rules find now, the way it would if it were new."
                />
                <Radio
                  value="release"
                  label="Put them back on offer"
                  description="Whoever the step offers them to can claim them."
                />
                <Radio value="keep" label="Leave them with them" description="They stay in their inbox." />
              </Stack>
            </Radio.Group>
          )}
          {left.length > 0 && work.do !== 'keep' && (
            <ReasonField value={work.reason} onChange={(reason) => setWork((w) => ({ ...w, reason }))} />
          )}
          <Text size="xs" c="dimmed">
            Tasks already in somebody's inbox stay where they are unless you choose otherwise above. A task waiting for a team is offered to whoever is in
            it when they look.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={setParticipantTeams.isPending} disabled={!teamsChanged(before, teams) || !ready}>
              Save teams
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
