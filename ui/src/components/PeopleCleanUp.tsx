import { Alert, Badge, Button, Checkbox, Group, Loader, Modal, Pagination, SegmentedControl, Stack, Table, Text, TextInput } from '@mantine/core';
import { Search } from 'lucide-react';
import { useState } from 'react';

import { describeUses, splitByUse } from '../domain/peopleCleanUp';
import { matchesQuery } from '../domain/textSearch';
import { useCleanUpParticipants, useParticipantUses } from '../hooks/useParticipants';
import type { PeopleCleanUp as CleanUpResult, PersonUsage } from '../services/domains/participantService';
import { errorMessage } from '../services/shared/errors';

/** Rows a page of either list shows: a directory can be thousands of people. */
const PAGE_SIZE = 25;

/** How many of the people a clean-up kept are named before "and N more". */
const KEPT_SHOWN = 20;

interface PeopleCleanUpProps {
  opened: boolean;
  onClose: () => void;
}

/**
 * Removes the people nothing in this project needs.
 *
 * Somebody is needed while an open task names them, a request they started is
 * still running, a live process or decision names them, or somebody reports
 * to them. Everyone else is listed, all ticked; the engine checks each again
 * when they are removed, so somebody who became needed meanwhile stays.
 */
export function PeopleCleanUp({ opened, onClose }: PeopleCleanUpProps) {
  return (
    <Modal opened={opened} onClose={onClose} size="lg" radius="md" title={<Text fw={700}>Clean up People</Text>}>
      {/* Mounted only while open, so each opening reads the project afresh and starts with everybody ticked. */}
      {opened && <CleanUpBody onClose={onClose} />}
    </Modal>
  );
}

function CleanUpBody({ onClose }: { onClose: () => void }) {
  const { data: people = [], isLoading, error, refetch } = useParticipantUses(true);
  const cleanUp = useCleanUpParticipants();
  const [view, setView] = useState<'free' | 'needed'>('free');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  // Who was unticked. Everybody nothing needs starts ticked, so the selection
  // is what is left of them rather than a copy that would need keeping in step.
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(new Set());
  const [result, setResult] = useState<CleanUpResult | null>(null);

  if (result) return <CleanUpDone result={result} onClose={onClose} />;
  if (isLoading) {
    return (
      <Group justify="center" p="lg">
        <Loader size="sm" />
        <Text size="sm" c="dimmed">Checking what each person is still needed for…</Text>
      </Group>
    );
  }
  if (error) {
    return (
      <Stack gap="md">
        <Alert color="red" title="The check could not be run">
          {errorMessage(error, 'Nothing was changed. Try again in a moment.')}
        </Alert>
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>Close</Button>
          <Button onClick={() => refetch()}>Try again</Button>
        </Group>
      </Stack>
    );
  }

  const { free, needed } = splitByUse(people);
  const selected = free.filter((p) => !unticked.has(p.id));
  const shown = (view === 'free' ? free : needed).filter((p) => matchesQuery(query, p.username, p.display_name));
  const pageCount = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const onPage = shown.slice((Math.min(page, pageCount) - 1) * PAGE_SIZE, Math.min(page, pageCount) * PAGE_SIZE);
  const toggle = (id: string, on: boolean) => {
    const next = new Set(unticked);
    if (on) next.delete(id);
    else next.add(id);
    setUnticked(next);
  };

  return (
    <Stack gap="md">
      <Text size="sm">
        Remove the people nothing in this project needs: they hold no open task, started no request that is still
        running, are not named in a live process or decision, and nobody reports to them.
      </Text>
      <Text size="sm" c="dimmed">
        Their record and what they did are kept, and importing them again brings them back. Each person is
        checked again as they are removed, so anybody who became needed meanwhile stays.
      </Text>

      <SegmentedControl
        aria-label="Which people to show"
        value={view}
        onChange={(v) => {
          setView(v as 'free' | 'needed');
          setPage(1);
        }}
        data={[
          { value: 'free', label: `Nothing needs them (${free.length})` },
          { value: 'needed', label: `Still needed (${needed.length})` },
        ]}
      />

      <TextInput
        aria-label="Search people"
        placeholder="Search by name"
        leftSection={<Search size={16} />}
        value={query}
        onChange={(e) => {
          setQuery(e.currentTarget.value);
          setPage(1);
        }}
      />

      {view === 'free' && free.length === 0 && (
        <Text size="sm" c="teal">Everybody in this project's People is still needed. There is nobody to clean up.</Text>
      )}
      {view === 'needed' && needed.length === 0 && (
        <Text size="sm" c="dimmed">Nothing in this project needs anybody in its People.</Text>
      )}

      {view === 'free' && free.length > 0 && (
        <Checkbox
          label={`Select all ${free.length}`}
          checked={selected.length === free.length}
          indeterminate={selected.length > 0 && selected.length < free.length}
          onChange={(e) => setUnticked(e.currentTarget.checked ? new Set() : new Set(free.map((p) => p.id)))}
        />
      )}

      {onPage.length > 0 && (
        <Table verticalSpacing="xs">
          <Table.Tbody>
            {onPage.map((person) => (
              <Table.Tr key={person.id}>
                {view === 'free' && (
                  <Table.Td w={36}>
                    <Checkbox
                      aria-label={`Remove ${person.display_name || person.username}`}
                      checked={!unticked.has(person.id)}
                      onChange={(e) => toggle(person.id, e.currentTarget.checked)}
                    />
                  </Table.Td>
                )}
                <Table.Td w={view === 'needed' ? 220 : undefined}>
                  <PersonName person={person} />
                </Table.Td>
                {view === 'needed' && (
                  <Table.Td>
                    <Text size="sm" c="dimmed">{describeUses(person.uses)}</Text>
                  </Table.Td>
                )}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
      {pageCount > 1 && (
        <Group justify="center">
          <Pagination value={Math.min(page, pageCount)} onChange={setPage} total={pageCount} size="sm" aria-label="Pages of people" />
        </Group>
      )}

      <Group justify="flex-end">
        <Button variant="default" onClick={onClose}>Cancel</Button>
        <Button
          color="red"
          disabled={selected.length === 0}
          loading={cleanUp.isPending}
          onClick={() => cleanUp.mutate(selected.map((p) => p.id), { onSuccess: setResult })}
        >
          {selected.length === 0 ? 'Nobody selected' : `Remove ${selected.length} ${selected.length === 1 ? 'person' : 'people'}`}
        </Button>
      </Group>
    </Stack>
  );
}

function PersonName({ person }: { person: PersonUsage }) {
  return (
    <Group gap="xs" wrap="nowrap">
      <Stack gap={0}>
        <Text size="sm" fw={500}>{person.display_name || person.username}</Text>
        {person.display_name && <Text size="xs" c="dimmed">{person.username}</Text>}
      </Stack>
      {!person.active && <Badge size="xs" variant="light" color="gray">Inactive</Badge>}
    </Group>
  );
}

function CleanUpDone({ result, onClose }: { result: CleanUpResult; onClose: () => void }) {
  const kept = result.kept ?? [];
  const removed = result.removed.length;
  return (
    <Stack gap="md">
      <Alert color={removed > 0 ? 'teal' : 'gray'} title={removed > 0 ? 'People cleaned up' : 'Nobody was removed'}>
        {removed === 0
          ? 'Everybody selected turned out to be needed, or could not be removed.'
          : `${removed} ${removed === 1 ? 'person was' : 'people were'} removed from this project's People.`}
      </Alert>
      {kept.length > 0 && (
        <Stack gap={4}>
          <Text size="sm" fw={600}>Kept ({kept.length})</Text>
          {kept.slice(0, KEPT_SHOWN).map((k) => (
            <Text size="sm" key={k.id}>
              <Text span fw={500}>{k.username || 'Unknown person'}</Text>
              <Text span c="dimmed">{` — ${k.uses && k.uses.length > 0 ? `still needed: ${describeUses(k.uses)}` : k.why}`}</Text>
            </Text>
          ))}
          {kept.length > KEPT_SHOWN && <Text size="sm" c="dimmed">and {kept.length - KEPT_SHOWN} more</Text>}
        </Stack>
      )}
      <Group justify="flex-end">
        <Button onClick={onClose}>Done</Button>
      </Group>
    </Stack>
  );
}
