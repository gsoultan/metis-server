import {
  ActionIcon,
  Badge,
  Button,
  Card,
  CopyButton,
  Modal,
  Group,
  Pagination,
  Select,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
} from '@mantine/core';
import { BadgeCheck, Briefcase, Eraser, FolderTree, IdCard, KeyRound, ListChecks, Network, Plane, RefreshCw, Search, Trash2, Upload, UserCheck, UserCircle, UserX, Users } from 'lucide-react';
import { useDebouncedValue } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { useState } from 'react';

import { PageHeader } from '../components/PageHeader';
import { NewPasswordInput } from '../components/password/NewPasswordInput';
import { ParticipantActivation } from '../components/ParticipantActivation';
import { PersonPlaceDialog } from '../components/units/PersonPlaceDialog';
import { RolesPanel } from '../components/units/RolesPanel';
import { UnitsPanel } from '../components/units/UnitsPanel';
import { mainPosition, personName, positionLabel } from '../domain/units';
import { ParticipantFields } from '../components/ParticipantFields';
import { ParticipantAway } from '../components/ParticipantAway';
import { ParticipantChain } from '../components/ParticipantChain';
import { awayLabel } from '../domain/participantAway';
import { PersonFields } from '../components/PersonFields';
import { DeviceCount } from '../components/DeviceCount';
import { ParticipantDevices } from '../components/ParticipantDevices';
import { useDeviceCounts } from '../hooks/useParticipantDevices';
import { PeopleImportWizard } from '../components/peopleImport/PeopleImportWizard';
import { ParticipantSources } from '../components/ParticipantSources';
import { PeopleSyncBar } from '../components/directorySync/PeopleSyncBar';
import { SyncResultModal, type SyncResult } from '../components/directorySync/SyncResultModal';
import { fromDirectory, sourceOf } from '../domain/directorySync';
import { useSources, useSyncPerson } from '../hooks/useParticipantSources';
import { errorMessage } from '../services/shared/errors';
import { PeopleSwitchOver } from '../components/PeopleSwitchOver';
import { PeopleCleanUp } from '../components/PeopleCleanUp';
import { EmptyState, ErrorState, TableLoadingState } from '../components/state';
import {
  STANDING_LABELS,
  standingOf,
  type Participant,
  type ParticipantSource,
} from '../domain/participantImport';
import { hasRole } from '../domain/access';
import { MIN_PASSWORD_LENGTH } from '../domain/password';
import { PRIVILEGED_ROLE, QUERY_AUTHOR_ROLE } from '../domain/roles';
import { matchesQuery } from '../domain/textSearch';
import { useAppStore } from '../store/useAppStore';
import { useViewerAccess } from '../hooks/useViewerAccess';
import {
  useParticipantsPage,
  useRemoveParticipant,
  useSetParticipantPassword,
} from '../hooks/useParticipants';
import { useTranslation } from '../i18n/context';

dayjs.extend(relativeTime);

const COLUMNS = 5;

const PAGE_SIZES = ['25', '50', '100'];

/** How long typing pauses before the search is sent: one request per pause, not per key. */
const SEARCH_PAUSE_MS = 250;

const STANDING_COLOURS: Record<string, string> = {
  ready: 'green',
  'no-credentials': 'yellow',
  inactive: 'gray',
};

/**
 * The people this project's processes can assign work to.
 *
 * Deliberately not the same page as platform accounts, and deliberately not
 * next to them in the navigation. They were one list, which meant one role
 * list answered two unrelated questions — who may approve an invoice, and who
 * may deploy a process model — so giving somebody an inbox gave them the
 * platform.
 *
 * These are per project: two projects naming an approver "ada" mean two
 * different people.
 */
/** The tabs of the People page, in the order they are shown. */
export type PeopleTab = 'people' | 'units' | 'roles' | 'fields';

export function ParticipantList({ tab = 'people', onTab = () => {} }: { tab?: PeopleTab; onTab?: (tab: PeopleTab) => void } = {}) {
  const { t } = useTranslation();
  const access = useViewerAccess();
  const isAdmin = hasRole(access, PRIVILEGED_ROLE);
  const isDesigner = hasRole(access, PRIVILEGED_ROLE) || hasRole(access, 'DESIGNER');
  const deviceCounts = useDeviceCounts(isDesigner);
  const [devicesOf, setDevicesOf] = useState<{ id: string; name: string } | null>(null);
  const projectId = useAppStore((state) => state.currentProjectId);
  const signInAddress = projectId ? `${window.location.origin}/p/?project=${encodeURIComponent(projectId)}` : '';
  const [query, setQuery] = useState('');
  const [sentQuery] = useDebouncedValue(query.trim(), SEARCH_PAUSE_MS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  // A project's directory can be thousands of people, so the table shows a
  // page of it and the search runs on the server, where it finds people on
  // pages the table is not showing.
  const { data, isLoading, error, refetch } = useParticipantsPage({ page, pageSize, search: sentQuery });
  const removeParticipant = useRemoveParticipant();
  const setPassword = useSetParticipantPassword();
  // The person whose password is being set, and what has been typed so far.
  const [passwordFor, setPasswordFor] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  // The person being removed, held while the confirmation is open. Removal is
  // reversible, so this asks rather than warns — but it still asks, because the
  // row it hides is somebody a running process may be about to assign work to.
  const [removing, setRemoving] = useState<string | null>(null);
  // The person being deactivated or activated.
  const [activating, setActivating] = useState<string | null>(null);
  // The person whose positions and roles are being changed.
  const [placeFor, setPlaceFor] = useState<string | null>(null);
  // The person whose details (department, grade…) are being changed.
  const [fieldsFor, setFieldsFor] = useState<string | null>(null);
  // The person being marked away or back.
  const [awayFor, setAwayFor] = useState<string | null>(null);
  // The person whose managers and reports are open.
  const [chainOf, setChainOf] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [cleanUpOpen, setCleanUpOpen] = useState(false);
  // Directories are an administrator's: only they see where people came from
  // and can sync one person now.
  const sources = useSources();
  const directories = isAdmin ? sources.data?.sources ?? [] : [];
  const syncPerson = useSyncPerson();
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null);
  const syncNow = async (person: Participant, sourceId: string) => {
    const name = person.display_name || person.username;
    try {
      const summary = await syncPerson.mutateAsync({ sourceId, username: person.username });
      setSyncResult({ title: name, summary });
    } catch (err: unknown) {
      notifications.show({ title: `${name} could not be synced`, message: errorMessage(err, 'Nothing was changed.'), color: 'red' });
    }
  };

  const listed: Participant[] = data?.participants ?? [];
  const pageInfo = data?.pageInfo;
  // An engine that does not page the directory answers everybody and no page;
  // the search then runs over what came back, as it did before paging.
  const people = pageInfo || !sentQuery
    ? listed
    : listed.filter((p) => matchesQuery(sentQuery, p.username, p.display_name ?? '', p.email ?? ''));
  const total = pageInfo?.total ?? people.length;
  const pageCount = pageInfo ? Math.max(1, Math.ceil(pageInfo.total / pageInfo.pageSize)) : 1;
  // A removal can empty the last page; the page before it is the one that exists.
  if (pageInfo && listed.length === 0 && pageInfo.total > 0 && page > pageCount) {
    setPage(pageCount);
  }
  // Held for the confirmation's wording: it names the person rather than saying
  // "this participant", because the row it is about has already scrolled.
  const removedPerson = listed.find((person) => person.id === removing) ?? null;
  const passwordPerson = listed.find((person) => person.id === passwordFor) ?? null;
  const activatingPerson = listed.find((person) => person.id === activating) ?? null;
  const placePerson = listed.find((person) => person.id === placeFor) ?? null;
  const fieldsPerson = listed.find((person) => person.id === fieldsFor) ?? null;
  const awayPerson = listed.find((person) => person.id === awayFor) ?? null;
  const chainPerson = listed.find((person) => person.id === chainOf) ?? null;

  if (error) {
    return <ErrorState error={error} action="load the people in this project" onRetry={() => refetch()} />;
  }

  return (
    <Stack gap="xl">
      <PageHeader
        title={t('page.people.title')}
        description={t('page.people.subtitle')}
        actions={
          <Group gap="sm">
            {/* The engine refuses anybody below a designer; hiding it spares them a button that only says no. */}
            {isDesigner && (
              <Button variant="default" leftSection={<Eraser size={16} />} onClick={() => setCleanUpOpen(true)}>
                Clean up
              </Button>
            )}
            <Button
              variant="filled"
              color="indigo"
              leftSection={<Upload size={16} />}
              onClick={() => setImportOpen(true)}
            >
              Import
            </Button>
          </Group>
        }
      />

      <Tabs value={tab} onChange={(value) => onTab((value as PeopleTab) ?? 'people')} keepMounted={false}>
        <Tabs.List mb="md">
          <Tabs.Tab value="people" leftSection={<Users size={16} />}>People</Tabs.Tab>
          <Tabs.Tab value="units" leftSection={<FolderTree size={16} />}>Units</Tabs.Tab>
          <Tabs.Tab value="roles" leftSection={<BadgeCheck size={16} />}>Roles</Tabs.Tab>
          {isDesigner && <Tabs.Tab value="fields" leftSection={<ListChecks size={16} />}>Fields</Tabs.Tab>}
        </Tabs.List>
        <Tabs.Panel value="units"><UnitsPanel canChange={isDesigner} /></Tabs.Panel>
        <Tabs.Panel value="roles"><RolesPanel canChange={isDesigner} /></Tabs.Panel>
        {isDesigner && <Tabs.Panel value="fields"><PersonFields /></Tabs.Panel>}
        <Tabs.Panel value="people">
      <Stack gap="xl">
      {signInAddress && (
        <Card withBorder radius="lg" p="md">
          <Group justify="space-between" wrap="nowrap">
            <Stack gap={2}>
              <Text fw={600} size="sm">{t('page.people.signInAddress')}</Text>
              <Text size="sm" c="dimmed" style={{ wordBreak: 'break-all' }}>{signInAddress}</Text>
            </Stack>
            <CopyButton value={signInAddress}>
              {({ copied, copy }) => (
                <Button variant="light" size="xs" onClick={copy}>
                  {copied ? t('page.people.copied') : t('page.people.copy')}
                </Button>
              )}
            </CopyButton>
          </Group>
        </Card>
      )}

      {isAdmin && <PeopleSyncBar />}

      <Card withBorder radius="lg" p={0}>
        <Group p="md" justify="space-between">
          <TextInput
            aria-label="Search people"
            placeholder="Search by name or email"
            leftSection={<Search size={16} />}
            value={query}
            onChange={(e) => {
              setQuery(e.currentTarget.value);
              setPage(1);
            }}
            w={320}
          />
          {total > 0 && (
            <Text size="xs" c="dimmed">
              {sentQuery
                ? `${total.toLocaleString()} ${total === 1 ? 'matches' : 'match'}`
                : `${total.toLocaleString()} in this project`}
            </Text>
          )}
        </Group>

        {isLoading && <TableLoadingState columns={COLUMNS} />}

        {!isLoading && people.length === 0 && !sentQuery && (
          <EmptyState
            icon={Users}
            title="Nobody here yet"
            description="Import a directory from a file, an API or a database query, so processes have somebody to assign work to."
          />
        )}

        {!isLoading && people.length === 0 && sentQuery !== '' && (
          <EmptyState
            icon={Search}
            title="Nobody matches"
            description={`Nobody in this project has "${sentQuery}" in their name, username or email.`}
          />
        )}

        {!isLoading && people.length > 0 && (
          <Table.ScrollContainer minWidth={720}>
            <Table verticalSpacing="sm" highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>Person</Table.Th>
                  <Table.Th>Email</Table.Th>
                  <Table.Th>Position</Table.Th>
                  <Table.Th>Roles</Table.Th>
                  <Table.Th>Standing</Table.Th>
                  {isDesigner && <Table.Th>Phones for push</Table.Th>}
                  <Table.Th ta="right">Actions</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {people.map((person) => {
                  const standing = standingOf(person);
                  const meta = STANDING_LABELS[standing];
                  return (
                    <Table.Tr key={person.id}>
                      <Table.Td>
                        <Group gap="sm">
                          <ThemeIcon variant="light" color="gray" radius="xl" size="md">
                            <UserCircle size={16} />
                          </ThemeIcon>
                          <Stack gap={0}>
                            <Text size="sm" fw={600}>{person.display_name || person.username}</Text>
                            <Text size="xs" c="dimmed" ff="monospace">{person.username}</Text>
                            <SyncedFrom person={person} sources={directories} />
                          </Stack>
                        </Group>
                      </Table.Td>
                      <Table.Td><Text size="sm" c="dimmed">{person.email || '—'}</Text></Table.Td>
                      <Table.Td><PositionCell person={person} /></Table.Td>
                      <Table.Td>
                        <Group gap={4}>
                          {(person.roles ?? []).length === 0
                            ? <Text size="xs" c="dimmed">—</Text>
                            : (person.roles ?? []).map((role) =>
                                fromDirectory(person, role) ? (
                                  <Tooltip key={role} label="From the directory: its next sync can take it away">
                                    <Badge size="sm" variant="outline" color="blue">{role}</Badge>
                                  </Tooltip>
                                ) : (
                                  <Badge key={role} size="sm" variant="light" color="blue">{role}</Badge>
                                ))}
                        </Group>
                      </Table.Td>
                      <Table.Td>
                        <Group gap={4} wrap="nowrap">
                        <Tooltip label={meta.hint} multiline w={260}>
                          <Badge
                            size="sm"
                            variant="light"
                            color={STANDING_COLOURS[standing]}
                            leftSection={standing === 'no-credentials' ? <KeyRound size={10} /> : undefined}
                          >
                            {meta.label}
                          </Badge>
                        </Tooltip>
                        {person.away && (
                          <Tooltip label={person.away.note || 'Steps that skip people who are away pass them by'}>
                            <Badge size="sm" variant="light" color="grape" leftSection={<Plane size={10} />}>
                              {awayLabel(person.away)}
                            </Badge>
                          </Tooltip>
                        )}
                        </Group>
                      </Table.Td>
                      {isDesigner && (
                        <Table.Td>
                          <DeviceCount
                            count={deviceCounts.data?.[person.id] ?? 0}
                            loading={deviceCounts.isLoading}
                            onOpen={() => setDevicesOf({ id: person.id, name: person.display_name || person.username })}
                          />
                        </Table.Td>
                      )}
                      <Table.Td ta="right">
                        <Group gap={4} justify="flex-end" wrap="nowrap">
                          {(() => {
                            const source = sourceOf(person, directories);
                            return source ? (
                              <Tooltip label={`Read ${person.display_name || person.username} from ${source.name} now`}>
                                <ActionIcon
                                  variant="subtle"
                                  aria-label={`Sync ${person.display_name || person.username} now`}
                                  loading={syncPerson.isPending && syncPerson.variables?.username === person.username}
                                  onClick={() => syncNow(person, source.id)}
                                >
                                  <RefreshCw size={16} />
                                </ActionIcon>
                              </Tooltip>
                            ) : null;
                          })()}
                          <Tooltip label="Set the password they sign in to their tasks with">
                            <ActionIcon
                              variant="subtle"
                              aria-label={`Set a password for ${person.display_name || person.username}`}
                              onClick={() => { setNewPassword(''); setPasswordFor(person.id); }}
                            >
                              <KeyRound size={16} />
                            </ActionIcon>
                          </Tooltip>
                          {isDesigner && (
                            <Tooltip label="Their positions in units, and their roles">
                              <ActionIcon
                                variant="subtle"
                                aria-label={`Change the positions and roles of ${person.display_name || person.username}`}
                                onClick={() => setPlaceFor(person.id)}
                              >
                                <Briefcase size={16} />
                              </ActionIcon>
                            </Tooltip>
                          )}
                          {isDesigner && (
                            <Tooltip label="Set their details, like department or grade">
                              <ActionIcon
                                variant="subtle"
                                aria-label={`Change the details of ${person.display_name || person.username}`}
                                onClick={() => setFieldsFor(person.id)}
                              >
                                <IdCard size={16} />
                              </ActionIcon>
                            </Tooltip>
                          )}
                          {isDesigner && (
                            <Tooltip label="Mark them away for a time, or back">
                              <ActionIcon
                                variant="subtle"
                                aria-label={`Mark ${person.display_name || person.username} away or back`}
                                onClick={() => setAwayFor(person.id)}
                              >
                                <Plane size={16} />
                              </ActionIcon>
                            </Tooltip>
                          )}
                          <Tooltip label="Who they report to, and who reports to them">
                            <ActionIcon
                              variant="subtle"
                              aria-label={`Show who is above and below ${person.display_name || person.username}`}
                              onClick={() => setChainOf(person.id)}
                            >
                              <Network size={16} />
                            </ActionIcon>
                          </Tooltip>
                          {isDesigner && (
                            <Tooltip label={person.active ? 'Stop them signing in and getting work; settle the tasks they hold' : 'Let them sign in and get work again'}>
                              <ActionIcon
                                variant="subtle"
                                color={person.active ? 'orange' : 'teal'}
                                aria-label={`${person.active ? 'Deactivate' : 'Activate'} ${person.display_name || person.username}`}
                                onClick={() => setActivating(person.id)}
                              >
                                {person.active ? <UserX size={16} /> : <UserCheck size={16} />}
                              </ActionIcon>
                            </Tooltip>
                          )}
                          <Tooltip label="Take them out of this project's directory">
                            <ActionIcon
                              variant="subtle"
                              color="red"
                              aria-label={`Remove ${person.display_name || person.username}`}
                              loading={removeParticipant.isPending && removing === person.id}
                              onClick={() => setRemoving(person.id)}
                            >
                              <Trash2 size={16} />
                            </ActionIcon>
                          </Tooltip>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}

        {pageInfo && pageInfo.total > pageInfo.pageSize && (
          <Group justify="space-between" px="md" py="sm" wrap="wrap" gap="sm">
            <Text size="sm" c="dimmed">
              {`${(pageInfo.page - 1) * pageInfo.pageSize + 1}–` +
                `${Math.min(pageInfo.page * pageInfo.pageSize, pageInfo.total)}` +
                ` of ${pageInfo.total.toLocaleString()} people`}
            </Text>
            <Group gap="sm" wrap="nowrap">
              <Select
                aria-label="People per page"
                data={PAGE_SIZES}
                value={String(pageSize)}
                onChange={(value) => {
                  if (!value) return;
                  setPageSize(Number(value));
                  setPage(1);
                }}
                size="xs"
                w={92}
                allowDeselect={false}
                comboboxProps={{ withinPortal: true }}
              />
              <Pagination
                // The server reports the page it served, after clamping; using
                // the requested value would let the highlight disagree with
                // what is on screen.
                value={pageInfo.page}
                onChange={setPage}
                total={pageCount}
                size="sm"
                withEdges
                getControlProps={(control) => ({
                  'aria-label': {
                    first: 'First page',
                    last: 'Last page',
                    next: 'Next page',
                    previous: 'Previous page',
                  }[control] ?? undefined,
                })}
              />
            </Group>
          </Group>
        )}
      </Card>

      {isDesigner && <PeopleSwitchOver />}

      {/*
        Directories are administrative: each holds a connection string or an
        endpoint token, so the list alone says where they live. The server
        refuses a non-admin either way; hiding it is so nobody is shown a
        control that will only ever say no.
      */}
      {isAdmin && <ParticipantSources />}
      <SyncResultModal result={syncResult} onClose={() => setSyncResult(null)} />
      </Stack>
        </Tabs.Panel>
      </Tabs>

      <Modal
        opened={removing !== null}
        onClose={() => setRemoving(null)}
        radius="md"
        title={<Text fw={700}>Remove from the directory</Text>}
      >
        <Stack gap="md">
          <Text size="sm">
            {removedPerson
              ? `${removedPerson.display_name || removedPerson.username} will no longer appear in this project's directory.`
              : 'They will no longer appear in this project\'s directory.'}
          </Text>
          <Text size="sm" c="dimmed">
            Any task already in their inbox stays where it is — a task names its assignee rather
            than pointing at them, so work does not disappear when somebody leaves. Importing a
            directory that names them again brings them back with their teams.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setRemoving(null)}>Cancel</Button>
            <Button
              color="red"
              loading={removeParticipant.isPending}
              onClick={() => {
                if (!removing) return;
                removeParticipant.mutate(removing, { onSettled: () => setRemoving(null) });
              }}
            >
              Remove
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={passwordFor !== null}
        onClose={() => setPasswordFor(null)}
        radius="md"
        title={<Text fw={700}>Set a password</Text>}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!passwordFor) return;
            setPassword.mutate({ id: passwordFor, password: newPassword }, { onSuccess: () => setPasswordFor(null) });
          }}
        >
          <Stack gap="md">
            <Text size="sm">
              {passwordPerson
                ? `${passwordPerson.display_name || passwordPerson.username} signs in to their tasks with this password.`
                : 'They sign in to their tasks with this password.'}
            </Text>
            <NewPasswordInput
              label="New password"
              description={`At least ${MIN_PASSWORD_LENGTH} characters. Any session they had ends.`}
              subject="their password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.currentTarget.value)}
              onGenerate={setNewPassword}
              autoComplete="new-password"
              data-autofocus
            />
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setPasswordFor(null)}>Cancel</Button>
              <Button type="submit" loading={setPassword.isPending} disabled={newPassword.trim().length === 0}>
                Set password
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      <ParticipantActivation person={activatingPerson} onClose={() => setActivating(null)} />
      <PersonPlaceDialog person={placePerson} onClose={() => setPlaceFor(null)} />
      <ParticipantFields person={fieldsPerson} onClose={() => setFieldsFor(null)} />
      <ParticipantAway person={awayPerson} onClose={() => setAwayFor(null)} />
      <ParticipantChain person={chainPerson} onClose={() => setChainOf(null)} />
      <ParticipantDevices person={devicesOf} onClose={() => setDevicesOf(null)} />

      <PeopleCleanUp opened={cleanUpOpen} onClose={() => setCleanUpOpen(false)} />

      <PeopleImportWizard
        opened={importOpen}
        onClose={() => setImportOpen(false)}
        allowDatabase={isAdmin || hasRole(access, QUERY_AUTHOR_ROLE)}
        allowKeepInSync={isAdmin}
      />
    </Stack>
  );
}

/**
 * A person's main position: the title and unit, who they report to, and how
 * many other positions they hold. Without positions, the teams they are in.
 */
/** Which directory last wrote somebody, and when; nothing for somebody added by hand. */
function SyncedFrom({ person, sources }: { person: Participant; sources: ParticipantSource[] }) {
  const source = sourceOf(person, sources);
  if (!source) return null;
  return (
    <Text size="xs" c="dimmed">
      From {source.name}{person.synced_at ? ` · synced ${dayjs(person.synced_at).fromNow()}` : ''}
    </Text>
  );
}

function PositionCell({ person }: { person: Participant }) {
  const main = mainPosition(person.positions);
  const others = (person.positions ?? []).filter((position) => position.held && position !== main).length;
  if (!main) {
    return (person.groups ?? []).length === 0
      ? <Text size="xs" c="dimmed">—</Text>
      : <Text size="sm">{(person.groups ?? []).join(', ')}</Text>;
  }
  return (
    <Stack gap={0}>
      <Group gap={6} wrap="nowrap">
        <Text size="sm">{positionLabel(main)}</Text>
        {others > 0 && <Badge size="xs" variant="light" color="gray">+{others} more</Badge>}
      </Group>
      {main.reports_to && <Text size="xs" c="dimmed">Reports to {personName(main.reports_to)}</Text>}
    </Stack>
  );
}
