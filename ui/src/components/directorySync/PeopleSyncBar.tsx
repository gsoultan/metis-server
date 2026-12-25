import { Button, Card, Group, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { RefreshCw, Repeat } from 'lucide-react';
import { useState } from 'react';

import { combine, runnableSources } from '../../domain/directorySync';
import type { ImportSummary } from '../../domain/participantImport';
import { useSources, useSyncSource } from '../../hooks/useParticipantSources';
import { errorMessage } from '../../services/shared/errors';
import { SyncResultModal, type SyncResult } from './SyncResultModal';

dayjs.extend(relativeTime);

/**
 * The directories People is kept in step with, and "Sync all now", at the top
 * of the list. Shown to administrators only, and only once a directory exists.
 */
export function PeopleSyncBar() {
  const { data } = useSources();
  const sync = useSyncSource();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SyncResult | null>(null);
  const sources = runnableSources(data?.sources ?? []);
  if (sources.length === 0) return null;

  const latest = sources
    .map((source) => source.last_run?.at)
    .filter((at): at is string => !!at)
    .sort()
    .at(-1);

  // One after another: each source takes its own lock, and running them
  // together would only make them contend for the same people.
  const syncAll = async () => {
    setRunning(true);
    const done: Array<ImportSummary & { deactivated?: number }> = [];
    const failed: string[] = [];
    for (const source of sources) {
      try {
        done.push(await sync.mutateAsync(source.id));
      } catch (err: unknown) {
        failed.push(`${source.name}: ${errorMessage(err, 'not read')}`);
      }
    }
    setRunning(false);
    if (failed.length > 0) {
      notifications.show({ title: 'Some directories could not be synced', message: failed.join('\n'), color: 'red' });
    }
    if (done.length > 0) {
      setResult({ title: sources.length === 1 ? sources[0].name : 'Every directory', summary: combine(done) });
    }
  };

  return (
    <Card withBorder radius="md" p="sm">
      <Group justify="space-between" wrap="nowrap">
        <Group gap="xs" wrap="nowrap">
          <Repeat size={16} />
          <Text size="sm">
            Kept in step with <Text span fw={600}>{sources.map((source) => source.name).join(', ')}</Text>
            {latest ? <Text span c="dimmed"> · last synced {dayjs(latest).fromNow()}</Text> : null}
          </Text>
        </Group>
        <Button size="compact-sm" variant="light" leftSection={<RefreshCw size={14} />} loading={running} onClick={syncAll}>
          Sync all now
        </Button>
      </Group>
      <SyncResultModal result={result} onClose={() => setResult(null)} />
    </Card>
  );
}
