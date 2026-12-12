import { Button, Group, Modal, Stack, Text, Textarea } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useState } from 'react';

import { AWAY_NOTE_LIMIT, awayDraftOf, awayProblem, awayToSend, type AwayDraft } from '../domain/participantAway';
import type { Participant } from '../domain/participantImport';
import { useSetParticipantAway } from '../hooks/useParticipants';

/**
 * Marks a person away for a time, or back.
 *
 * A step set to skip people who are away passes them by while they are, and
 * offers the task to whoever else it finds. Nothing they already hold moves:
 * that is what deactivating, or handing a task over, is for.
 */
export function ParticipantAway({ person, onClose }: { person: Participant | null; onClose: () => void }) {
  // Keyed on the person, so opening it for somebody else starts from their leave.
  return person ? <AwayDialog key={person.id} person={person} onClose={onClose} /> : null;
}

const toDate = (value: string | Date | null) => (value ? new Date(value) : null);

function AwayDialog({ person, onClose }: { person: Participant; onClose: () => void }) {
  const [draft, setDraft] = useState<AwayDraft>(() => awayDraftOf(person.away));
  const setAway = useSetParticipantAway();
  const name = person.display_name || person.username;
  const problem = awayProblem(draft);

  return (
    <Modal opened onClose={onClose} radius="md" title={<Text fw={700}>Away: {name}</Text>}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (problem) return;
          setAway.mutate({ id: person.id, away: awayToSend(draft) }, { onSuccess: onClose });
        }}
      >
        <Stack gap="md">
          <Text size="sm">
            Steps that skip people who are away pass {name} by until they are back. Tasks they already hold stay
            with them.
          </Text>
          <Group grow align="flex-start">
            <DateInput
              label="First day away"
              description="Left empty, from now."
              value={draft.from}
              onChange={(value: string | Date | null) => setDraft({ ...draft, from: toDate(value) })}
              clearable
            />
            <DateInput
              label="Back on"
              value={draft.back}
              onChange={(value: string | Date | null) => setDraft({ ...draft, back: toDate(value) })}
              data-autofocus
            />
          </Group>
          <Textarea
            label="Note"
            placeholder="Annual leave"
            autosize
            minRows={2}
            maxLength={AWAY_NOTE_LIMIT}
            value={draft.note}
            onChange={(event) => setDraft({ ...draft, note: event.currentTarget.value })}
          />
          {problem && draft.back && <Text size="xs" c="red">{problem}</Text>}
          <Group justify="flex-end">
            {person.away && (
              <Button
                variant="subtle"
                color="teal"
                loading={setAway.isPending}
                onClick={() => setAway.mutate({ id: person.id, away: null }, { onSuccess: onClose })}
              >
                Mark back now
              </Button>
            )}
            <Button variant="default" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={setAway.isPending} disabled={problem !== null}>
              Save
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
