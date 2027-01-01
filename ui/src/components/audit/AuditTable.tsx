import { Anchor, Table, Text, Tooltip } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useRef, useState } from 'react';

import { VirtualRows } from '../VirtualRows';
import { auditTypeLabel, formatWhen, shortId, type AuditOperation } from '../../domain/auditOperations';
import { useTranslation } from '../../i18n/context';
import { processService } from '../../services/api';

const COLUMNS = 5;

/** The rows, for the live log and an archived month alike. */
export function AuditTable({
  operations,
  projectNames,
  linkInstances = true,
}: {
  operations: AuditOperation[];
  projectNames: Map<string, string>;
  /**
   * Whether an instance id opens the instance. Not in an archived month: its
   * instances were archived or deleted before the month could be, so there is
   * nothing for the link to open.
   */
  linkInstances?: boolean;
}) {
  const { t } = useTranslation();
  const scrollRef = useRef<HTMLDivElement>(null);
  return (
    <Table.ScrollContainer minWidth={860} ref={scrollRef}>
      <Table verticalSpacing="sm" highlightOnHover>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('audit.column.when')}</Table.Th>
            <Table.Th>{t('audit.column.who')}</Table.Th>
            <Table.Th>{t('audit.column.what')}</Table.Th>
            <Table.Th>{t('audit.column.narrative')}</Table.Th>
            <Table.Th>{t('audit.column.instance')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        {/* Loaded a page at a time here, and an archived month holds thousands:
            below a hundred rows this renders exactly what it always did. */}
        <VirtualRows
          items={operations}
          columnCount={COLUMNS}
          scrollRef={scrollRef}
          renderRow={(operation) => (
            <Table.Tr key={operation.id}>
              <Table.Td style={{ whiteSpace: 'nowrap' }}>
                <Text size="sm" component="time" dateTime={operation.at}>
                  {formatWhen(operation.at)}
                </Text>
              </Table.Td>
              <Table.Td>
                <Text size="sm" fw={500}>{operation.actor}</Text>
              </Table.Td>
              <Table.Td>
                <Text size="sm">{auditTypeLabel(operation.type, t)}</Text>
              </Table.Td>
              <Table.Td>
                <Text size="sm">{operation.narrative}</Text>
                {projectNames.has(operation.project_id) && (
                  <Text size="xs" c="dimmed">{projectNames.get(operation.project_id)}</Text>
                )}
              </Table.Td>
              <Table.Td>
                {operation.instance_id && linkInstances ? <InstanceLink instanceId={operation.instance_id} /> : null}
                {operation.instance_id && !linkInstances ? (
                  <Text size="sm" ff="monospace">{shortId(operation.instance_id)}</Text>
                ) : null}
              </Table.Td>
            </Table.Tr>
          )}
        />
      </Table>
    </Table.ScrollContainer>
  );
}

/**
 * The instance an operation touched, opened in the designer's instance view.
 *
 * That view needs the instance's definition as well as its id, and an
 * operation carries only the id, so the instance is read when somebody asks
 * to open it — from the cache the designer will use anyway — rather than once
 * per row on every page of the log.
 */
function InstanceLink({ instanceId }: { instanceId: string }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [opening, setOpening] = useState(false);

  const open = async () => {
    setOpening(true);
    let definitionId: string | undefined;
    try {
      const result = await queryClient.fetchQuery({
        queryKey: ['instance', instanceId],
        queryFn: ({ signal }) => processService.getInstance(instanceId, signal),
      });
      definitionId = result.instance?.definition?.id || undefined;
    } catch {
      // Opened without its definition: the instance view still says what it
      // can, and the reason it could not read the rest.
    } finally {
      setOpening(false);
    }
    void navigate({ to: '/designer', search: { instanceId, definitionId } });
  };

  return (
    <Tooltip label={t('audit.openInstance')} openDelay={400}>
      <Anchor
        component="button"
        type="button"
        size="sm"
        ff="monospace"
        onClick={() => void open()}
        disabled={opening}
        aria-label={t('audit.openInstanceNamed', { id: shortId(instanceId) })}
      >
        {shortId(instanceId)}
      </Anchor>
    </Tooltip>
  );
}
