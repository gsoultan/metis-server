import { ActionIcon, Alert, Badge, Button, Code, Group, Modal, Paper, Stack, Table, Text, Tooltip, VisuallyHidden } from '@mantine/core';
import { AlertCircle, KeyRound, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  keyRoleLabel,
  keyStanding,
  sortKeys,
  type IntegrationKey,
  type MadeIntegrationKey,
} from '../../domain/integrationKeys';
import { useIntegrationKeys, useRevokeIntegrationKey } from '../../hooks/useIntegrationKeys';
import { errorMessage } from '../../services/shared/errors';
import { RequestError } from '../../services/shared/rest';
import { EmptyState, ErrorState, TableLoadingState } from '../state';
import { MadeIntegrationKeyDialog } from './MadeIntegrationKeyDialog';
import { NewIntegrationKeyDialog } from './NewIntegrationKeyDialog';

/**
 * The organization's integration API keys: what its own programs call Metis
 * with. An administrator makes one for each program, with only the roles it
 * needs, and revokes it when the program no longer should.
 */
export function IntegrationKeys({ organizationName }: { organizationName: string }) {
  const keys = useIntegrationKeys();
  const [making, setMaking] = useState(false);
  const [made, setMade] = useState<MadeIntegrationKey | null>(null);
  const [revoking, setRevoking] = useState<IntegrationKey | null>(null);

  if (keys.isLoading) return <TableLoadingState rows={3} columns={5} />;
  if (keys.error instanceof RequestError && keys.error.status === 404) return <KeysUnavailable />;
  if (keys.error) return <ErrorState error={keys.error} action="load the API keys" onRetry={() => keys.refetch()} />;

  const now = new Date();
  const list = sortKeys(keys.data ?? [], now);

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap="xl">
        <Text size="sm" c="dimmed" maw={640}>
          Your own programs use an API key to call Metis for {organizationName}, for example with the Go SDK's{' '}
          <Code>metis.WithToken(key)</Code>. A key acts only in this organization, with the roles you give it, and is
          never asked for an authenticator code.
        </Text>
        <Button leftSection={<Plus size={16} />} onClick={() => setMaking(true)} style={{ flex: 'none' }}>
          New API key
        </Button>
      </Group>

      {list.length === 0 ? (
        <EmptyState
          icon={KeyRound}
          title="No API keys yet"
          description="Make one for each program that calls Metis, so you can revoke one without stopping the others."
        />
      ) : (
        <Paper withBorder radius="md">
          <KeyTable keys={list} now={now} onRevoke={setRevoking} />
        </Paper>
      )}
      <Text size="xs" c="dimmed">
        A key is shown once, when it is made; Metis keeps only a fingerprint of it. A key can never hold the
        Administrator role, make other keys or manage members. Revoking a key stops it at once.
      </Text>

      <NewIntegrationKeyDialog
        organizationName={organizationName}
        opened={making}
        onClose={() => setMaking(false)}
        onMade={(key) => {
          setMaking(false);
          setMade(key);
        }}
      />
      <MadeIntegrationKeyDialog made={made} onClose={() => setMade(null)} />
      <RevokeDialog keyToRevoke={revoking} onClose={() => setRevoking(null)} />
    </Stack>
  );
}

function KeyTable({ keys, now, onRevoke }: { keys: IntegrationKey[]; now: Date; onRevoke: (key: IntegrationKey) => void }) {
  return (
    <Table verticalSpacing="sm" horizontalSpacing="md">
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Name</Table.Th>
          <Table.Th>Key</Table.Th>
          <Table.Th>Can</Table.Th>
          <Table.Th>Expires</Table.Th>
          <Table.Th>Last used</Table.Th>
          <Table.Th><VisuallyHidden>Actions</VisuallyHidden></Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {keys.map((key) => (
          <KeyRow key={key.id} keyItem={key} now={now} onRevoke={onRevoke} />
        ))}
      </Table.Tbody>
    </Table>
  );
}

function KeyRow({ keyItem: key, now, onRevoke }: { keyItem: IntegrationKey; now: Date; onRevoke: (key: IntegrationKey) => void }) {
  const standing = keyStanding(key, now);
  const stopped = standing.kind === 'revoked' || standing.kind === 'expired';
  const color = stopped ? 'gray' : 'blue';
  return (
    <Table.Tr style={stopped ? { opacity: 0.6 } : undefined}>
      <Table.Td>
        <Text size="sm" fw={600}>{key.name}</Text>
        <Text size="xs" c="dimmed">
          {key.created_by ? `made by ${key.created_by} · ` : ''}{new Date(key.created_at).toLocaleDateString()}
        </Text>
      </Table.Td>
      <Table.Td><Code>{key.prefix}…</Code></Table.Td>
      <Table.Td>
        <Group gap={4}>
          {key.roles.map((role) => (
            <Badge key={role} size="sm" variant="light" color={color}>{keyRoleLabel(role)}</Badge>
          ))}
        </Group>
      </Table.Td>
      <Table.Td><ExpiryCell keyItem={key} now={now} /></Table.Td>
      <Table.Td>
        <Text size="sm" c={key.last_used_at ? undefined : 'dimmed'}>
          {key.last_used_at ? new Date(key.last_used_at).toLocaleString() : 'Never used'}
        </Text>
      </Table.Td>
      <Table.Td ta="right">
        {!stopped && (
          <Tooltip label="Revoke">
            <ActionIcon variant="light" color="red" aria-label={`Revoke ${key.name}`} onClick={() => onRevoke(key)}>
              <Trash2 size={16} />
            </ActionIcon>
          </Tooltip>
        )}
      </Table.Td>
    </Table.Tr>
  );
}

function ExpiryCell({ keyItem: key, now }: { keyItem: IntegrationKey; now: Date }) {
  const standing = keyStanding(key, now);
  switch (standing.kind) {
    case 'revoked':
      return <Badge size="sm" variant="light" color="gray">Revoked {new Date(key.revoked_at ?? '').toLocaleDateString()}</Badge>;
    case 'expired':
      return <Badge size="sm" variant="light" color="gray">Expired {new Date(key.expires_at ?? '').toLocaleDateString()}</Badge>;
    case 'expiring':
      return (
        <Badge size="sm" variant="light" color="orange">
          {standing.days === 1 ? 'In 1 day' : `In ${standing.days} days`}
        </Badge>
      );
    case 'live':
      return <Text size="sm">{key.expires_at ? new Date(key.expires_at).toLocaleDateString() : 'Never'}</Text>;
  }
}

function RevokeDialog({ keyToRevoke, onClose }: { keyToRevoke: IntegrationKey | null; onClose: () => void }) {
  const revoke = useRevokeIntegrationKey();
  const close = () => {
    revoke.reset();
    onClose();
  };
  return (
    <Modal opened={keyToRevoke !== null} onClose={close} title={`Revoke ${keyToRevoke?.name ?? 'this key'}?`}>
      <Stack gap="md">
        <Text size="sm">
          The program using it is refused from its next call. This cannot be undone: to let it in again, make a new key.
        </Text>
        {revoke.isError && (
          <Alert color="red" icon={<AlertCircle size={18} />}>{errorMessage(revoke.error, 'The key could not be revoked.')}</Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={close}>Cancel</Button>
          <Button
            color="red"
            loading={revoke.isPending}
            onClick={() => keyToRevoke && revoke.mutate(keyToRevoke.id, { onSuccess: close })}
          >
            Revoke key
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function KeysUnavailable() {
  return (
    <EmptyState
      icon={KeyRound}
      title="API keys are not available on this server"
      description="This Metis forwards to an engine running elsewhere, which signs its own callers in. Programs sign in to that engine directly."
    />
  );
}
