import { Alert, Badge, Center, Group, Loader, Modal, SegmentedControl, Stack, Text } from '@mantine/core';
import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';

import type { Participant } from '../domain/participantImport';
import { useManagers, useReports } from '../hooks/useParticipants';
import type { ChainPerson, PeopleChain } from '../services/domains/participantService';
import { errorMessage } from '../services/shared/errors';

/**
 * Who is above a person and who is below them, read through who reports to
 * whom. A step can be offered to the starter's manager, or to the manager
 * several levels up, so this shows the people such a step would reach.
 */
export function ParticipantChain({ person, onClose }: { person: Participant | null; onClose: () => void }) {
  return person ? <ChainDialog key={person.id} person={person} onClose={onClose} /> : null;
}

function ChainDialog({ person, onClose }: { person: Participant; onClose: () => void }) {
  const [depth, setDepth] = useState<'1' | 'all'>('1');
  const managers = useManagers(person.id);
  const reports = useReports(person.id, depth === 'all' ? 'all' : 1);
  const name = person.display_name || person.username;

  return (
    <Modal opened onClose={onClose} radius="md" size="lg" title={<Text fw={700}>Above and below {name}</Text>}>
      <Stack gap="lg">
        <Stack gap="xs">
          <Text fw={600} size="sm">Managers</Text>
          <ChainList
            chain={managers.data}
            loading={managers.isLoading}
            error={managers.error}
            empty={`Nobody is named as who ${name} reports to.`}
            levelWord={(level) => (level === 1 ? 'Manager' : `${level} levels up`)}
          />
        </Stack>
        <Stack gap="xs">
          <Group justify="space-between">
            <Text fw={600} size="sm">Reports</Text>
            <SegmentedControl
              size="xs"
              value={depth}
              onChange={(value) => setDepth(value as '1' | 'all')}
              data={[
                { value: '1', label: 'Direct' },
                { value: 'all', label: 'Everyone below' },
              ]}
            />
          </Group>
          <ChainList
            chain={reports.data}
            loading={reports.isLoading}
            error={reports.error}
            empty={`Nobody reports to ${name}.`}
            levelWord={(level) => (level === 1 ? 'Direct' : `${level} levels down`)}
          />
        </Stack>
      </Stack>
    </Modal>
  );
}

function ChainList({
  chain,
  loading,
  error,
  empty,
  levelWord,
}: {
  chain: PeopleChain | undefined;
  loading: boolean;
  error: unknown;
  empty: string;
  levelWord: (level: number) => string;
}) {
  if (loading) {
    return (
      <Center py="md">
        <Loader size="sm" />
      </Center>
    );
  }
  if (error) {
    return (
      <Alert color="red" variant="light" icon={<AlertTriangle size={16} />}>
        {errorMessage(error, 'This could not be read.')}
      </Alert>
    );
  }
  const people: ChainPerson[] = chain?.people ?? [];
  return (
    <Stack gap="xs">
      {people.length === 0 && <Text size="sm" c="dimmed">{empty}</Text>}
      {people.map((p) => (
        <Group key={p.username} gap="sm" wrap="nowrap">
          <Badge size="sm" variant="light" color="gray">{levelWord(p.level)}</Badge>
          <Text size="sm" fw={500}>{p.display_name || p.username}</Text>
          <Text size="xs" c="dimmed" ff="monospace">{p.username}</Text>
          {!p.active && <Badge size="xs" color="orange" variant="light">Inactive</Badge>}
        </Group>
      ))}
      {chain?.ends && <Text size="xs" c="dimmed">{chain.ends}</Text>}
    </Stack>
  );
}
