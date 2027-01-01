import { Badge, Button, Card, Group, Loader, Modal, Stack, Table, Tabs, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useQueryClient } from '@tanstack/react-query';
import { Archive, Download, FolderOpen } from 'lucide-react';
import { useState } from 'react';

import { ErrorState } from '../state';
import { AuditTable } from './AuditTable';
import { formatWhen, shortId } from '../../domain/auditOperations';
import { csvBlob } from '../../domain/csv';
import {
  archiveCsv,
  archiveFilename,
  archiveMonthText,
  entryAsOperation,
  type AuditArchive,
  type AuditArchivePart,
} from '../../domain/dataRetention';
import { dataRetentionKeys, useAuditArchive, useAuditArchivePart } from '../../hooks/useDataRetention';
import { useTranslation } from '../../i18n/context';
import { dataRetentionService } from '../../services/domains/dataRetentionService';
import { errorMessage } from '../../services/shared/errors';
import { RequestError } from '../../services/shared/rest';
import { useAppStore } from '../../store/useAppStore';

/**
 * The months the engine moved out of the audit log, newest first.
 *
 * After thirteen whole months the engine seals each month's entries, finished
 * batch operations and decided requests for a second administrator into
 * parts, and takes them out of the live log. They stay readable here: each
 * part opens in full and saves as a spreadsheet. Nothing shows until a month
 * has been archived.
 */
export function AuditArchiveMonths({ projectNames }: { projectNames: Map<string, string> }) {
  const { t } = useTranslation();
  const { data: parts, error, refetch } = useAuditArchive(true);
  const [opened, setOpened] = useState<AuditArchivePart | null>(null);
  const exportPart = useExportPart();

  // An engine from before the archive has no such route: it has nothing
  // archived either, so there is nothing to say.
  if (error instanceof RequestError && error.status === 404) return null;
  if (error) {
    return (
      <Card withBorder radius="lg" p={0}>
        <ErrorState error={error} action="load the archived months" onRetry={() => void refetch()} size="sm" />
      </Card>
    );
  }
  if (!parts || parts.length === 0) return null;

  return (
    <Card withBorder radius="lg" p={0}>
      <Stack gap={2} px="md" py="sm">
        <Title order={2} size="h5"><Archive size={16} /> {t('audit.archive.title')}</Title>
        <Text size="sm" c="dimmed">{t('audit.archive.about')}</Text>
      </Stack>
      <Table.ScrollContainer minWidth={720}>
        <Table verticalSpacing="sm" highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t('audit.archive.column.month')}</Table.Th>
              <Table.Th>{t('audit.archive.column.entries')}</Table.Th>
              <Table.Th>{t('audit.archive.column.batchOperations')}</Table.Th>
              <Table.Th>{t('audit.archive.column.requests')}</Table.Th>
              <Table.Th>{t('audit.archive.column.archivedAt')}</Table.Th>
              <Table.Th aria-label={t('audit.archive.column.actions')} />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {parts.map((part) => {
              const month = monthName(part, t);
              return (
                <Table.Tr key={part.id}>
                  <Table.Td><Text size="sm" fw={500}>{month}</Text></Table.Td>
                  <Table.Td><Text size="sm">{part.entries}</Text></Table.Td>
                  <Table.Td><Text size="sm">{part.batch_operations}</Text></Table.Td>
                  <Table.Td><Text size="sm">{part.deviation_requests}</Text></Table.Td>
                  <Table.Td style={{ whiteSpace: 'nowrap' }}>
                    <Text size="sm" component="time" dateTime={part.archived_at}>{formatWhen(part.archived_at)}</Text>
                  </Table.Td>
                  <Table.Td>
                    <Group gap="xs" justify="flex-end" wrap="nowrap">
                      <Button size="xs" variant="light" leftSection={<FolderOpen size={14} />} onClick={() => setOpened(part)}
                        aria-label={t('audit.archive.openNamed', { month })}>
                        {t('audit.archive.open')}
                      </Button>
                      <Button size="xs" variant="default" leftSection={<Download size={14} />}
                        loading={exportPart.saving === part.id} onClick={() => void exportPart.save(part)}
                        aria-label={t('audit.archive.exportNamed', { month })}>
                        {t('audit.archive.export')}
                      </Button>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </Table.ScrollContainer>
      <ArchivedPart part={opened} projectNames={projectNames} onClose={() => setOpened(null)} />
    </Card>
  );
}

type Translate = (key: string, values?: Record<string, string | number>) => string;

/** "March 2025", or "March 2025, part 2" for a month kept in several parts. */
function monthName(part: AuditArchivePart, t: Translate): string {
  const month = archiveMonthText(part);
  return part.part > 1 ? t('audit.archive.monthPart', { month, part: part.part }) : month;
}

/** Saves a part as a spreadsheet, reading it from the cache the dialog uses when it is there. */
function useExportPart() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const organizationId = useAppStore((state) => state.currentOrganizationId);
  const [saving, setSaving] = useState<string | null>(null);

  const save = async (part: AuditArchivePart) => {
    setSaving(part.id);
    try {
      const opened = await queryClient.fetchQuery({
        queryKey: dataRetentionKeys.part(organizationId, part.id),
        queryFn: ({ signal }) => dataRetentionService.openArchive(part.id, signal),
        staleTime: Infinity,
      });
      downloadCsv(archiveCsv(opened.entries), archiveFilename(part));
    } catch (error) {
      notifications.show({ title: t('audit.archive.exportFailed'), message: errorMessage(error, ''), color: 'red' });
    } finally {
      setSaving(null);
    }
  };
  return { saving, save };
}

/** Hands the browser a file, as the dashboard's exports do. */
function downloadCsv(contents: string, filename: string) {
  const url = URL.createObjectURL(csvBlob(contents));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** One part, opened: its entries, batch operations and requests for a second administrator. */
function ArchivedPart({
  part,
  projectNames,
  onClose,
}: {
  part: AuditArchivePart | null;
  projectNames: Map<string, string>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { data, isLoading, error, refetch } = useAuditArchivePart(part?.id ?? null);

  return (
    <Modal opened={part !== null} onClose={onClose} size="xl" title={part ? monthName(part, t) : ''}>
      {error ? (
        <ErrorState error={error} action="open this month" onRetry={() => void refetch()} size="sm" />
      ) : isLoading || !data ? (
        <Loader size="sm" />
      ) : (
        <Tabs defaultValue="entries">
          <Tabs.List>
            <Tabs.Tab value="entries">{t('audit.archive.tab.entries', { count: data.entries.length })}</Tabs.Tab>
            <Tabs.Tab value="batch">{t('audit.archive.tab.batchOperations', { count: data.batch_operations.length })}</Tabs.Tab>
            <Tabs.Tab value="requests">{t('audit.archive.tab.requests', { count: data.deviation_requests.length })}</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="entries" pt="sm">
            <AuditTable operations={data.entries.map(entryAsOperation)} projectNames={projectNames} linkInstances={false} />
          </Tabs.Panel>
          <Tabs.Panel value="batch" pt="sm">
            <BatchOperations archive={data} />
          </Tabs.Panel>
          <Tabs.Panel value="requests" pt="sm">
            <Requests archive={data} />
          </Tabs.Panel>
        </Tabs>
      )}
    </Modal>
  );
}

function BatchOperations({ archive }: { archive: AuditArchive }) {
  const { t } = useTranslation();
  if (archive.batch_operations.length === 0) {
    return <Text size="sm" c="dimmed">{t('audit.archive.noBatchOperations')}</Text>;
  }
  return (
    <Table.ScrollContainer minWidth={640}>
      <Table verticalSpacing="xs">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('audit.column.when')}</Table.Th>
            <Table.Th>{t('audit.column.who')}</Table.Th>
            <Table.Th>{t('audit.archive.column.reason')}</Table.Th>
            <Table.Th>{t('audit.archive.column.outcome')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {archive.batch_operations.map((op) => (
            <Table.Tr key={op.id}>
              <Table.Td style={{ whiteSpace: 'nowrap' }}><Text size="sm">{formatWhen(op.requested_at)}</Text></Table.Td>
              <Table.Td><Text size="sm" fw={500}>{op.requested_by}</Text></Table.Td>
              <Table.Td>
                <Text size="sm">{op.reason}</Text>
                <Text size="xs" c="dimmed">{readable(op.kind)}</Text>
              </Table.Td>
              <Table.Td>
                <Text size="sm">
                  {t('audit.archive.batchOutcome', { total: op.total, succeeded: op.succeeded, failed: op.failed, skipped: op.skipped })}
                </Text>
                {op.stopped_by && (
                  <Text size="xs" c="dimmed">{t('audit.archive.stoppedBy', { name: op.stopped_by, reason: op.stop_reason ?? '' })}</Text>
                )}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

function Requests({ archive }: { archive: AuditArchive }) {
  const { t } = useTranslation();
  if (archive.deviation_requests.length === 0) {
    return <Text size="sm" c="dimmed">{t('audit.archive.noRequests')}</Text>;
  }
  return (
    <Table.ScrollContainer minWidth={640}>
      <Table verticalSpacing="xs">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('audit.column.when')}</Table.Th>
            <Table.Th>{t('audit.archive.column.requestedBy')}</Table.Th>
            <Table.Th>{t('audit.archive.column.reason')}</Table.Th>
            <Table.Th>{t('audit.archive.column.decision')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {archive.deviation_requests.map((request) => (
            <Table.Tr key={request.id}>
              <Table.Td style={{ whiteSpace: 'nowrap' }}><Text size="sm">{formatWhen(request.created_at)}</Text></Table.Td>
              <Table.Td><Text size="sm" fw={500}>{request.requested_by}</Text></Table.Td>
              <Table.Td>
                <Text size="sm">{request.reason}</Text>
                <Text size="xs" c="dimmed">
                  {readable(request.kind)}
                  {request.instance_id ? ` · ${shortId(request.instance_id)}` : ''}
                </Text>
              </Table.Td>
              <Table.Td>
                <Badge size="xs" variant="light" color="gray">{readable(request.status)}</Badge>
                {request.decided_by && (
                  <Text size="xs" c="dimmed">
                    {t('audit.archive.decidedBy', { name: request.decided_by, reason: request.decision_reason ?? '' })}
                  </Text>
                )}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

/** An engine word such as "bulk_cancel", as words: "bulk cancel". */
function readable(word: string): string {
  return word.replaceAll('_', ' ');
}
