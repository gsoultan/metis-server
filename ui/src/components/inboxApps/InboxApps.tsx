import { ActionIcon, Alert, Badge, Button, Code, Group, Modal, Paper, SegmentedControl, Stack, Switch, Table, Text, Title, Tooltip, VisuallyHidden } from '@mantine/core';
import { AlertCircle, Inbox, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { keyStanding, sortKeys } from '../../domain/integrationKeys';
import { actsFor, appCan, PERSONAL_KEY_DAYS, type InboxApp, type MadeInboxApp, type PersonalKeyPolicy } from '../../domain/inboxApps';
import { useInboxApps, usePersonalKeyPolicy, useRevokeInboxApp, useRotateInboxApp, useSetPersonalKeyPolicy } from '../../hooks/useInboxApps';
import { errorMessage } from '../../services/shared/errors';
import { RequestError } from '../../services/shared/rest';
import { EmptyState, ErrorState, TableLoadingState } from '../state';
import { MadeInboxAppDialog } from './MadeInboxAppDialog';
import { NewInboxAppDialog } from './NewInboxAppDialog';

/**
 * The organization's inbox apps: one key for each third-party app that shows
 * its people their tasks, acting for one named person on each call. Below
 * them, whether people may make keys of their own, and for how long.
 */
export function InboxApps({ organizationName }: { organizationName: string }) {
  const apps = useInboxApps();
  const [making, setMaking] = useState(false);
  const [made, setMade] = useState<MadeInboxApp | null>(null);
  const [revoking, setRevoking] = useState<InboxApp | null>(null);
  const [rotating, setRotating] = useState<InboxApp | null>(null);

  if (apps.isLoading) return <TableLoadingState rows={3} columns={6} />;
  if (apps.error instanceof RequestError && apps.error.status === 404) return <AppsUnavailable />;
  if (apps.error) return <ErrorState error={apps.error} action="load the inbox apps" onRetry={() => apps.refetch()} />;

  const now = new Date();
  const list = sortKeys(apps.data ?? [], now);

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap="xl">
        <Text size="sm" c="dimmed" maw={640}>
          An app such as an HR portal or a chat bot uses one key to show {organizationName}'s people their tasks. Each
          call names the person it is for; Metis checks them as if they had signed in, and their task history says
          which app acted for them.
        </Text>
        <Button leftSection={<Plus size={16} />} onClick={() => setMaking(true)} style={{ flex: 'none' }}>
          New inbox app
        </Button>
      </Group>

      {list.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No inbox apps yet"
          description="Make one for each app, so you can revoke one without stopping the others."
        />
      ) : (
        <Paper withBorder radius="md">
          <AppTable apps={list} now={now} onRevoke={setRevoking} onRotate={setRotating} />
        </Paper>
      )}
      <Text size="xs" c="dimmed">
        A key is shown once, when it is made; Metis keeps only a fingerprint of it. A key reaches only people's
        inboxes, never anything else in Metis. Revoking a key stops it at once.
      </Text>

      <PersonalKeys />

      <NewInboxAppDialog
        organizationName={organizationName}
        opened={making}
        onClose={() => setMaking(false)}
        onMade={(app) => {
          setMaking(false);
          setMade(app);
        }}
      />
      <MadeInboxAppDialog made={made} onClose={() => setMade(null)} />
      <RevokeDialog app={revoking} onClose={() => setRevoking(null)} />
      <RotateDialog
        app={rotating}
        onClose={() => setRotating(null)}
        onMade={(app) => {
          setRotating(null);
          setMade(app);
        }}
      />
    </Stack>
  );
}

interface AppTableProps {
  apps: InboxApp[];
  now: Date;
  onRevoke: (app: InboxApp) => void;
  onRotate: (app: InboxApp) => void;
}

function AppTable({ apps, now, onRevoke, onRotate }: AppTableProps) {
  return (
    <Table verticalSpacing="sm" horizontalSpacing="md">
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Name</Table.Th>
          <Table.Th>Key</Table.Th>
          <Table.Th>Acts for</Table.Th>
          <Table.Th>Can</Table.Th>
          <Table.Th>Expires</Table.Th>
          <Table.Th>Last used</Table.Th>
          <Table.Th><VisuallyHidden>Actions</VisuallyHidden></Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {apps.map((app) => (
          <AppRow key={app.id} app={app} now={now} onRevoke={onRevoke} onRotate={onRotate} />
        ))}
      </Table.Tbody>
    </Table>
  );
}

function AppRow({ app, now, onRevoke, onRotate }: { app: InboxApp } & Omit<AppTableProps, 'apps'>) {
  const standing = keyStanding(app, now);
  const stopped = standing.kind === 'revoked' || standing.kind === 'expired';
  const color = stopped ? 'gray' : 'blue';
  return (
    <Table.Tr style={stopped ? { opacity: 0.6 } : undefined}>
      <Table.Td>
        <Text size="sm" fw={600}>{app.name}</Text>
        <Text size="xs" c="dimmed">
          {app.created_by ? `made by ${app.created_by} · ` : ''}{new Date(app.created_at).toLocaleDateString()}
        </Text>
      </Table.Td>
      <Table.Td><Code>{app.prefix}…</Code></Table.Td>
      <Table.Td><Text size="sm">{actsFor(app)}</Text></Table.Td>
      <Table.Td>
        <Group gap={4}>
          {appCan(app).map((can) => (
            <Badge key={can} size="sm" variant="light" color={color}>{can}</Badge>
          ))}
        </Group>
      </Table.Td>
      <Table.Td><ExpiryCell app={app} now={now} /></Table.Td>
      <Table.Td>
        <Text size="sm" c={app.last_used_at ? undefined : 'dimmed'}>
          {app.last_used_at ? new Date(app.last_used_at).toLocaleString() : 'Never used'}
        </Text>
      </Table.Td>
      <Table.Td ta="right">
        {!stopped && (
          <Group gap="xs" justify="flex-end" wrap="nowrap">
            <Tooltip label="Make a second key">
              <ActionIcon variant="light" aria-label={`Make a second key for ${app.name}`} onClick={() => onRotate(app)}>
                <RefreshCw size={16} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label="Revoke">
              <ActionIcon variant="light" color="red" aria-label={`Revoke ${app.name}`} onClick={() => onRevoke(app)}>
                <Trash2 size={16} />
              </ActionIcon>
            </Tooltip>
          </Group>
        )}
      </Table.Td>
    </Table.Tr>
  );
}

function ExpiryCell({ app, now }: { app: InboxApp; now: Date }) {
  const standing = keyStanding(app, now);
  switch (standing.kind) {
    case 'revoked':
      return <Badge size="sm" variant="light" color="gray">Revoked {new Date(app.revoked_at ?? '').toLocaleDateString()}</Badge>;
    case 'expired':
      return <Badge size="sm" variant="light" color="gray">Expired {new Date(app.expires_at ?? '').toLocaleDateString()}</Badge>;
    case 'expiring':
      return (
        <Badge size="sm" variant="light" color="orange">
          {standing.days === 1 ? 'In 1 day' : `In ${standing.days} days`}
        </Badge>
      );
    case 'live':
      return <Text size="sm">{app.expires_at ? new Date(app.expires_at).toLocaleDateString() : 'Never'}</Text>;
  }
}

function RevokeDialog({ app, onClose }: { app: InboxApp | null; onClose: () => void }) {
  const revoke = useRevokeInboxApp();
  const close = () => {
    revoke.reset();
    onClose();
  };
  return (
    <Modal opened={app !== null} onClose={close} title={`Revoke ${app?.name ?? 'this app'}?`}>
      <Stack gap="md">
        <Text size="sm">
          The app is refused from its next call, for everybody it acts for. This cannot be undone: to let it in again,
          make a new inbox app.
        </Text>
        {revoke.isError && (
          <Alert color="red" icon={<AlertCircle size={18} />}>{errorMessage(revoke.error, 'The app could not be revoked.')}</Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={close}>Cancel</Button>
          <Button color="red" loading={revoke.isPending} onClick={() => app && revoke.mutate(app.id, { onSuccess: close })}>
            Revoke key
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function RotateDialog({ app, onClose, onMade }: { app: InboxApp | null; onClose: () => void; onMade: (made: MadeInboxApp) => void }) {
  const rotate = useRotateInboxApp();
  const close = () => {
    rotate.reset();
    onClose();
  };
  return (
    <Modal opened={app !== null} onClose={close} title={`Make a second key for ${app?.name ?? 'this app'}?`}>
      <Stack gap="md">
        <Text size="sm">
          The new key acts for the same people and may do the same things, and expires when this one does. The old key
          keeps working: move the app to the new one, then revoke the old.
        </Text>
        {rotate.isError && (
          <Alert color="red" icon={<AlertCircle size={18} />}>{errorMessage(rotate.error, 'The key could not be made.')}</Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={close}>Cancel</Button>
          <Button
            loading={rotate.isPending}
            onClick={() =>
              app &&
              rotate.mutate(
                { id: app.id, expiresAt: app.expires_at },
                {
                  onSuccess: (made) => {
                    rotate.reset();
                    onMade(made);
                  },
                },
              )
            }
          >
            Make key
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

/** Whether people may make keys of their own, and the longest one lives. */
function PersonalKeys() {
  const policy = usePersonalKeyPolicy();
  // An engine older than the rule has no answer for it, and people's keys
  // there never end: nothing to set.
  if (policy.error instanceof RequestError && policy.error.status === 404) return null;
  if (policy.error) {
    return <ErrorState error={policy.error} action="load the rule for people's own keys" onRetry={() => policy.refetch()} />;
  }
  if (!policy.data) return null;
  return <PersonalKeysForm key={`${policy.data.keys_on}-${policy.data.max_days}`} saved={policy.data} />;
}

function PersonalKeysForm({ saved }: { saved: PersonalKeyPolicy }) {
  const save = useSetPersonalKeyPolicy();
  const [keysOn, setKeysOn] = useState(saved.keys_on);
  const [days, setDays] = useState(String(saved.max_days));
  const changed = keysOn !== saved.keys_on || Number(days) !== saved.max_days;
  const shorter = Number(days) < saved.max_days;

  return (
    <Paper withBorder radius="md" p="lg">
      <Stack gap="sm">
        <Title order={4}>People's own keys</Title>
        <Text size="sm" c="dimmed" maw={640}>
          A person can make a key for a system of their own. It works only their inbox, and stops when it expires.
        </Text>
        <Switch
          label="People may make their own keys"
          description="Off stops every key people have at once. Turned on again, each works until it expires."
          checked={keysOn}
          onChange={(event) => setKeysOn(event.currentTarget.checked)}
        />
        <Stack gap={4}>
          <Text size="sm" fw={500} id="personal-key-days-label">A key lives at most</Text>
          <SegmentedControl
            aria-labelledby="personal-key-days-label"
            disabled={!keysOn}
            data={PERSONAL_KEY_DAYS.map((d) => ({ value: String(d), label: `${d} days` }))}
            value={days}
            onChange={setDays}
            style={{ alignSelf: 'flex-start' }}
          />
          {shorter && (
            <Text size="xs" c="orange">
              Keys people already have will stop {days} days from now at the latest.
            </Text>
          )}
        </Stack>
        {save.isError && (
          <Alert color="red" icon={<AlertCircle size={18} />}>{errorMessage(save.error, 'The rule could not be saved.')}</Alert>
        )}
        <Group justify="flex-end">
          <Button disabled={!changed} loading={save.isPending} onClick={() => save.mutate({ keys_on: keysOn, max_days: Number(days) })}>
            Save
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}

function AppsUnavailable() {
  return (
    <EmptyState
      icon={Inbox}
      title="Inbox apps are not available on this server"
      description="The engine this Metis uses is older than inbox apps. They appear here once it is upgraded."
    />
  );
}
