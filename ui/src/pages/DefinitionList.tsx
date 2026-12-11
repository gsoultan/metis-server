import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Center,
  Group,
  Loader,
  Modal,
  Pagination,
  Select,
  Skeleton,
  Stack,
  Table,
  Text,
  ThemeIcon,
  Tooltip,
  Menu,
} from '@mantine/core';
import { useNavigate } from '@tanstack/react-router';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { Eye, GitBranch, History, MoreHorizontal, Network, PencilLine, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { RowNameLink } from '../components/RowNameLink';
import { lazy, Suspense, useState } from 'react';

import { BPMNGraph } from '../components/BPMNGraph';
import { CreationWizard } from '../components/CreationWizard';
import { PageHeader } from '../components/PageHeader';
/**
 * Loaded on demand, not with the page.
 *
 * The modal pulls in Mantine's date-time picker for scheduling a cutover, which
 * is about 10 kB of the critical path for a dialog that opens on a button
 * press — enough on its own to push first paint over its ceiling.
 */
const VersionHistoryModal = lazy(() =>
  import('../components/VersionHistoryModal').then((m) => ({ default: m.VersionHistoryModal })),
);
import { ErrorState } from '../components/state';
import { versionsByKey } from '../domain/definitionVersions';
import { rowVersions } from '../domain/versionRollout';
// The two dialogs need only enough to name a definition and start it; keeping
// the state to this shape avoids coupling to either the list's or the detail
// endpoint's fuller (and differently-cased) type.
type DefinitionRef = { id: string; key: string; name: string; version: number };
import { useDefinition, useDefinitions } from '../hooks/useProcess';
import { StartRunDialog } from '../components/StartRunDialog';
import { useLiveVersions } from '../hooks/useDefinitions';
import { useDrafts } from '../hooks/useDrafts';
import { DRAFTS_QUERY_KEY } from '../hooks/useServerDraft';
import { draftsForList } from '../domain/draftSaving';
import { deleteDraft, type DraftSummary } from '../services/domains/definitionDraftService';
import { errorMessage } from '../services/shared/errors';
import { useAppStore } from '../store/useAppStore';
import { useQueryClient } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { useTranslation } from '../i18n/context';

dayjs.extend(relativeTime);

const PAGE_SIZES = ['25', '50', '100'];
const COLUMNS = 5;

export function DefinitionList({ onEditModel, hideHeader, onAddExamples }: {
  onEditModel?: (id: string) => void;
  hideHeader?: boolean;
  /** Offered beside "Create your first process" while the list is empty. */
  onAddExamples?: () => void;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const { data, isLoading, error, refetch } = useDefinitions(page, pageSize);
  const { data: liveData } = useLiveVersions();
  const liveVersions = liveData?.live ?? {};
  const [selectedDef, setSelectedDef] = useState<DefinitionRef | null>(null);
  const [historyKey, setHistoryKey] = useState<string | null>(null);
  const [wizardOpened, setWizardOpened] = useState(false);
  // The process waiting for "yes, start it".
  const [pendingRun, setPendingRun] = useState<DefinitionRef | null>(null);
  // Processes being designed. Only those who may design can read them, so a
  // refusal here is "no drafts to show", not a failure of the list.
  const { data: draftData } = useDrafts();
  const [discarding, setDiscarding] = useState<DraftSummary | null>(null);
  const [discardBusy, setDiscardBusy] = useState(false);
  const projectId = useAppStore((state) => state.currentProjectId);
  const queryClient = useQueryClient();
  const discardConfirmed = async () => {
    if (!discarding || !projectId) return;
    setDiscardBusy(true);
    try {
      await deleteDraft(projectId, discarding.process_key, discarding.revision);
      void queryClient.invalidateQueries({ queryKey: [DRAFTS_QUERY_KEY, projectId] });
      setDiscarding(null);
    } catch (failure) {
      notifications.show({ title: 'The draft was not discarded', message: errorMessage(failure), color: 'red' });
    } finally {
      setDiscardBusy(false);
    }
  };

  const { data: fullDefData, isLoading: isFullLoading } = useDefinition(selectedDef?.id || null);

  const [appliedPageSize, setAppliedPageSize] = useState(pageSize);
  if (pageSize !== appliedPageSize) {
    setAppliedPageSize(pageSize);
    setPage(1);
  }

  const definitions = data?.definitions ?? [];
  const pageInfo = data?.pageInfo;
  // One row per key, showing the version that is actually live rather than the
  // highest one deployed. Those are the same thing until somebody stages a
  // version, and different in the way that matters after — the newest version
  // may be one no instance will ever start on.
  const rows = Object.values(versionsByKey(definitions))
    .map((group) => rowVersions(group, liveVersions))
    .filter((row) => row !== null);
  const latestDefinitions = rows.map((row) => row.live);

  const drafts = draftsForList(draftData ?? [], [
    ...Object.keys(liveVersions),
    ...definitions.map((definition) => definition.key),
  ]);
  const openDraft = (key: string) => navigate({ to: '/designer', search: { draft: key } });

  /** The version waiting behind the live one for this key, if any. */
  const stagedFor = (key: string) =>
    rows.find((row) => row.live.key === key)?.staged?.version ?? null;

  if (isLoading) {
    return (
      <Stack gap="xl">
        <Skeleton height={40} radius="md" />
        <Card shadow="sm" radius="lg" withBorder p={0}>
          <Table.ScrollContainer minWidth={800}>
            <Table verticalSpacing="md" horizontalSpacing="xl">
              <Table.Thead><HeaderRow /></Table.Thead>
              <Table.Tbody>
                {Array.from({ length: 4 }).map((_, i) => (
                  <Table.Tr key={i}>
                    <Table.Td><Skeleton height={16} width="60%" /></Table.Td>
                    <Table.Td><Skeleton height={16} width="40%" /></Table.Td>
                    <Table.Td><Skeleton height={16} width={40} /></Table.Td>
                    <Table.Td><Skeleton height={16} width="50%" /></Table.Td>
                    <Table.Td><Skeleton height={16} width={100} ml="auto" /></Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Card>
      </Stack>
    );
  }

  // A rejected request previously fell through to the empty state, so an
  // outage was reported to the user as "you have nothing".
  if (error) {
    return <ErrorState error={error} action="load your process models" onRetry={() => refetch()} />;
  }


  return (
    <Stack gap="xl">
      {!hideHeader && (
        <PageHeader
          title={t('page.definitions.title')}
          description={t('page.definitions.subtitle')}
          actions={
            <Button variant="filled" color="indigo" leftSection={<Plus size={16} />} onClick={() => setWizardOpened(true)}>
              Create New
            </Button>
          }
        />
      )}

      <Card shadow="sm" radius="lg" withBorder p={0}>
        <Table.ScrollContainer minWidth={800}>
          <Table verticalSpacing="md" horizontalSpacing="xl" highlightOnHover>
            <Table.Thead><HeaderRow /></Table.Thead>
            <Table.Tbody>
              {drafts.notDeployed.map((draft) => (
                <DraftRow
                  key={draft.id}
                  draft={draft}
                  onOpen={() => openDraft(draft.process_key)}
                  onDiscard={() => setDiscarding(draft)}
                />
              ))}
              {latestDefinitions.length === 0 && drafts.notDeployed.length === 0 ? (
                <Table.Tr>
                  <Table.Td colSpan={COLUMNS}>
                    <Stack align="center" py={60} gap="sm">
                      <ThemeIcon size={60} radius="xl" variant="light" color="gray">
                        <GitBranch size={32} />
                      </ThemeIcon>
                      <Text fw={700} size="lg">No models found</Text>
                      <Text ta="center" c="dimmed" maw={400}>
                        Start by creating your first process definition to automate your workflow.
                      </Text>
                      <Group gap="sm" mt="md">
                        <Button variant="subtle" onClick={() => setWizardOpened(true)}>Create your first process</Button>
                        {onAddExamples && (
                          <Button variant="light" color="indigo" onClick={onAddExamples}>Add the worked examples</Button>
                        )}
                      </Group>
                    </Stack>
                  </Table.Td>
                </Table.Tr>
              ) : (
                latestDefinitions.map((def) => (
                  <Table.Tr key={def.id}>
                    <Table.Td style={NAME_CELL}>
                      <Group gap="sm" wrap="nowrap">
                        <ThemeIcon color="indigo" variant="light" radius="md">
                          <Network size={16} />
                        </ThemeIcon>
                        {/* The name opens the process, as a name does everywhere
                            else: the only way in was an unlabelled branch icon
                            among three others. */}
                        <Stack gap={0} style={{ minWidth: 0 }}>
                          <RowNameLink wrap name={def.name} onOpen={() => onEditModel?.(def.id)} />
                          {def.documentation && <Text size="xs" c="dimmed" lineClamp={1}>{def.documentation}</Text>}
                        </Stack>
                      </Group>
                    </Table.Td>
                    <Table.Td>
                      <Text size="xs" ff="monospace" c="dimmed" style={{ overflowWrap: 'anywhere' }}>{def.key}</Text>
                    </Table.Td>
                    <Table.Td>
                      {/*
                        These read "v1 live" and "v4 staged", and the column
                        clipped them to "V1 LI…" and "V4 STA…" — Mantine
                        uppercases a Badge label and ellipsises it on overflow,
                        and two of them in a nowrap Group shrink rather than
                        wrap. Which version is live is the single most important
                        fact about a deployed process, so it cannot be the thing
                        the layout drops first.
                      */}
                      <Group gap={6} wrap="wrap">
                        <Tooltip label="New instances start on this version">
                          <Badge
                            variant="light"
                            color="blue"
                            styles={{ label: { textTransform: 'none', overflow: 'visible' } }}
                          >
                            v{def.version} live
                          </Badge>
                        </Tooltip>
                        {drafts.byKey.has(def.key) && (
                          <DraftBadge draft={drafts.byKey.get(def.key) as DraftSummary} changes />
                        )}
                        {stagedFor(def.key) !== null && (
                          <Tooltip label={`v${stagedFor(def.key)} is deployed but takes no work yet. Promote it from Version history.`}>
                            <Badge
                              variant="outline"
                              color="orange"
                              size="sm"
                              styles={{ label: { textTransform: 'none', overflow: 'visible' } }}
                            >
                              v{stagedFor(def.key)} staged
                            </Badge>
                          </Tooltip>
                        )}
                      </Group>
                    </Table.Td>
                    <Table.Td>
                      <Text size="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>{dayjs(def.createdAt).fromNow()}</Text>
                    </Table.Td>
                    <Table.Td style={ACTIONS_CELL}>
                      {/*
                        Four icon buttons in four colours, three of them
                        unlabelled, used to sit here; which one edited the
                        process was a guess. Open and Run say what they do,
                        and the occasional actions are in a labelled menu.
                      */}
                      <Group gap="xs" justify="flex-end" wrap="nowrap">
                        <Button
                          size="xs"
                          variant="default"
                          leftSection={<Pencil size={14} />}
                          aria-label={`Edit ${def.name}`}
                          onClick={() => onEditModel?.(def.id)}
                        >
                          Open
                        </Button>
                        <Button
                          size="xs"
                          variant="light"
                          leftSection={<Play size={14} />}
                          onClick={() => setPendingRun(def)}
                        >
                          Run
                        </Button>
                        <Menu position="bottom-end" shadow="md" width={200}>
                          <Menu.Target>
                            <ActionIcon variant="subtle" color="gray" aria-label={`More for ${def.name}`}>
                              <MoreHorizontal size={16} />
                            </ActionIcon>
                          </Menu.Target>
                          <Menu.Dropdown>
                            <Menu.Item
                              leftSection={<Eye size={14} />}
                              aria-label={`View ${def.name}`}
                              onClick={() => setSelectedDef(def)}
                            >
                              Preview diagram
                            </Menu.Item>
                            <Menu.Item
                              leftSection={<History size={14} />}
                              aria-label={`Version history of ${def.name}`}
                              onClick={() => setHistoryKey(def.key)}
                            >
                              Version history
                            </Menu.Item>
                          </Menu.Dropdown>
                        </Menu>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))
              )}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>

        {/* Only the first page used to exist: the hook was paged, the page
            never read pageInfo, and a project's 26th process was unreachable. */}
        {pageInfo && pageInfo.total > pageInfo.pageSize && (
          <Group justify="space-between" px="md" py="sm" wrap="wrap" gap="sm">
            <Text size="sm" c="dimmed">
              {`${(pageInfo.page - 1) * pageInfo.pageSize + 1}–` +
                `${Math.min(pageInfo.page * pageInfo.pageSize, pageInfo.total)}` +
                ` of ${pageInfo.total.toLocaleString()} versions`}
            </Text>
            <Group gap="sm" wrap="nowrap">
              <Select
                aria-label="Versions per page"
                data={PAGE_SIZES}
                value={String(pageSize)}
                onChange={(value) => value && setPageSize(Number(value))}
                size="xs"
                w={92}
                allowDeselect={false}
                comboboxProps={{ withinPortal: true }}
              />
              <Pagination
                value={pageInfo.page}
                onChange={setPage}
                total={Math.max(1, Math.ceil(pageInfo.total / pageInfo.pageSize))}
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

      <StartRunDialog target={pendingRun} onClose={() => setPendingRun(null)} />

      <Modal
        opened={discarding !== null}
        onClose={() => setDiscarding(null)}
        title={<Text fw={700}>Discard the draft of “{discarding?.name}”?</Text>}
        radius="lg"
      >
        <Stack gap="md">
          <Text size="sm">
            The draft and everything in it since it was started are deleted. This cannot be undone. Nothing that is
            deployed changes.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setDiscarding(null)}>Keep it</Button>
            <Button color="red" loading={discardBusy} onClick={() => void discardConfirmed()}>Discard draft</Button>
          </Group>
        </Stack>
      </Modal>

      {/*
        The history is fetched rather than derived from the list page: which
        version is live, and how many instances each one is still finishing, are
        facts only the server has. Grouping the list client-side could show the
        version numbers but never the state that matters.
      */}
      {historyKey !== null && (
        <Suspense fallback={null}>
          <VersionHistoryModal
            processKey={historyKey}
            onClose={() => setHistoryKey(null)}
            onView={(version) => { setSelectedDef(version); setHistoryKey(null); }}
          />
        </Suspense>
      )}

      <Modal
        opened={!!selectedDef}
        onClose={() => setSelectedDef(null)}
        title={<Text fw={700}>{selectedDef?.name} (v{selectedDef?.version})</Text>}
        size="xl"
        radius="lg"
      >
        {isFullLoading ? (
          <Center py="xl"><Loader /></Center>
        ) : !!fullDefData?.definition && (
          <Stack gap="md">
            <BPMNGraph nodes={fullDefData.definition.nodes} flows={fullDefData.definition.flows} />
            <Group justify="flex-end">
              <Button onClick={() => setSelectedDef(null)}>Close</Button>
              <Button
                variant="filled"
                color="green"
                leftSection={<Play size={16} />}
                onClick={() => {
                  const d = fullDefData.definition;
                  setPendingRun(d ? { id: d.id, key: d.key, name: d.name, version: d.version } : null);
                  setSelectedDef(null);
                }}
              >
                Run
              </Button>
            </Group>
          </Stack>
        )}
      </Modal>

      <CreationWizard
        opened={wizardOpened}
        onClose={() => setWizardOpened(false)}
        initialType="process"
        onCreateProcess={(data) => navigate({ to: '/designer', search: { name: data.name, key: data.key } })}
        onCreateDecision={(data) => navigate({ to: '/decision-editor', search: { name: data.name, key: data.key } })}
      />
    </Stack>
  );
}

function HeaderRow() {
  return (
    <Table.Tr>
      <Table.Th>Process</Table.Th>
      <Table.Th>
        <Tooltip label="What other processes and the API call it by">
          <span>Reference</span>
        </Tooltip>
      </Table.Th>
      <Table.Th>Version</Table.Th>
      <Table.Th>Deployed</Table.Th>
      <Table.Th ta="right">Actions</Table.Th>
    </Table.Tr>
  );
}

/**
 * "Draft" on a process never deployed, "Draft changes" beside the live
 * version of one that is. Either way it says when and by whom, so a person
 * can tell their own work in progress from a colleague's.
 */
function DraftBadge({ draft, changes = false }: { draft: DraftSummary; changes?: boolean }) {
  const saved = `Saved ${dayjs(draft.updated_at).fromNow()}${draft.saved_by ? ` by ${draft.saved_by}` : ''}.`;
  return (
    <Tooltip
      label={
        changes
          ? `${saved} Open the process to carry on; deploy it to make it the live version.`
          : `${saved} Not deployed yet, so it cannot run. Open it to carry on, then deploy.`
      }
      multiline
      w={260}
    >
      <Badge
        variant="light"
        color="yellow"
        size={changes ? 'sm' : 'md'}
        leftSection={<PencilLine size={12} />}
        styles={{ label: { textTransform: 'none', overflow: 'visible' } }}
      >
        {changes ? 'Draft changes' : 'Draft'}
      </Badge>
    </Tooltip>
  );
}

/*
 * A long process name used to set the width of the whole table: the name
 * column grew to fit it, the table outgrew its card, and the Run button was
 * cut off at the right edge. A long name now takes two lines beside its
 * icon, a long reference breaks where it must, and the actions column is
 * exactly as wide as its buttons and never wraps.
 */
const NAME_CELL = { minWidth: 200 } as const;
const ACTIONS_CELL = { width: 1, whiteSpace: 'nowrap' } as const;

/** A process being designed and never deployed: it opens, and cannot run yet. */
function DraftRow({ draft, onOpen, onDiscard }: { draft: DraftSummary; onOpen: () => void; onDiscard: () => void }) {
  return (
    <Table.Tr>
      <Table.Td style={NAME_CELL}>
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon color="yellow" variant="light" radius="md">
            <Network size={16} />
          </ThemeIcon>
          <Stack gap={0} style={{ minWidth: 0 }}>
            <RowNameLink wrap name={draft.name} onOpen={onOpen} />
          </Stack>
        </Group>
      </Table.Td>
      <Table.Td>
        <Text size="xs" ff="monospace" c="dimmed" style={{ overflowWrap: 'anywhere' }}>{draft.process_key}</Text>
      </Table.Td>
      <Table.Td>
        <DraftBadge draft={draft} />
      </Table.Td>
      <Table.Td>
        <Text size="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>Not deployed</Text>
      </Table.Td>
      <Table.Td style={ACTIONS_CELL}>
        <Group gap="xs" justify="flex-end" wrap="nowrap">
          <Button size="xs" variant="default" leftSection={<Pencil size={14} />} aria-label={`Edit ${draft.name}`} onClick={onOpen}>
            Open
          </Button>
          <Tooltip label="Deploy it first: a draft cannot run">
            <Button size="xs" variant="light" leftSection={<Play size={14} />} disabled data-disabled>
              Run
            </Button>
          </Tooltip>
          <Menu position="bottom-end" shadow="md" width={200}>
            <Menu.Target>
              <ActionIcon variant="subtle" color="gray" aria-label={`More for ${draft.name}`}>
                <MoreHorizontal size={16} />
              </ActionIcon>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item color="red" leftSection={<Trash2 size={14} />} onClick={onDiscard}>
                Discard draft
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </Table.Td>
    </Table.Tr>
  );
}
