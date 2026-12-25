import { Alert, Badge, Button, Group, Modal, ScrollArea, SimpleGrid, Stack, Table, Text } from '@mantine/core';
import { AlertTriangle } from 'lucide-react';

import { needALook } from '../../domain/directorySync';
import type { ImportSummary } from '../../domain/participantImport';

export interface SyncResult {
  /** What was synced: a directory's name, or a person's. */
  title: string;
  summary: ImportSummary & { deactivated?: number };
}

/**
 * What a sync did: the counts, then everything that needs a look, then what
 * changed about where people sit. A toast is too small for a sync that moved
 * people or could not place them.
 */
export function SyncResultModal({ result, onClose }: { result: SyncResult | null; onClose: () => void }) {
  const summary = result?.summary;
  const look = summary ? needALook(summary) : [];
  const changes = summary?.changes ?? [];
  const counts = summary
    ? [
        { label: 'Added', value: summary.created },
        { label: 'Updated', value: summary.updated },
        { label: 'Moved', value: summary.moved ?? 0 },
        { label: 'Unchanged', value: summary.unchanged ?? 0 },
        { label: 'Stood down', value: summary.deactivated ?? 0 },
      ]
    : [];

  return (
    <Modal opened={result !== null} onClose={onClose} radius="md" size="lg" title={<Text fw={700}>{result?.title} synced</Text>}>
      {summary && (
        <Stack gap="md">
          <SimpleGrid cols={{ base: 3, sm: 5 }} spacing="xs">
            {counts.map((count) => (
              <Stack key={count.label} gap={0} align="center">
                <Text fw={700} size="lg">{count.value}</Text>
                <Text size="xs" c="dimmed">{count.label}</Text>
              </Stack>
            ))}
          </SimpleGrid>

          {look.length > 0 && (
            <Alert color="orange" variant="light" radius="md" icon={<AlertTriangle size={16} />} title={`Need a look (${look.length})`}>
              <Stack gap={4}>
                {look.map((item, i) => (
                  <Text key={`${item.line}-${i}`} size="sm">
                    {item.username ? <Text span fw={600}>{item.username}: </Text> : null}
                    {item.reason}
                  </Text>
                ))}
              </Stack>
            </Alert>
          )}

          {changes.length > 0 && (
            <Stack gap={4}>
              <Group gap="xs">
                <Text fw={600} size="sm">Changed</Text>
                {summary.changes_cut && <Badge size="xs" variant="light" color="gray">first {changes.length} shown</Badge>}
              </Group>
              <ScrollArea.Autosize mah={260}>
                <Table verticalSpacing={4}>
                  <Table.Tbody>
                    {changes.map((change, i) => (
                      <Table.Tr key={`${change.username}-${i}`}>
                        <Table.Td><Text size="sm" ff="monospace">{change.username}</Text></Table.Td>
                        <Table.Td><Text size="sm">{change.change}</Text></Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </ScrollArea.Autosize>
            </Stack>
          )}

          {look.length === 0 && changes.length === 0 && (
            <Text size="sm" c="dimmed">Nobody's unit, title, manager or roles changed.</Text>
          )}

          <Group justify="flex-end">
            <Button onClick={onClose}>Done</Button>
          </Group>
        </Stack>
      )}
    </Modal>
  );
}
