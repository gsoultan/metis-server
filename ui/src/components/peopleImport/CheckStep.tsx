import { Alert, Badge, Button, Checkbox, Group, SegmentedControl, Stack, Table, Text, TextInput } from '@mantine/core';
import { AlertTriangle, Download, Search } from 'lucide-react';
import { Fragment, useState, useTransition } from 'react';

import {
  OUTCOME_LABELS,
  countOf,
  linesOf,
  openTasksOnRenames,
  positionText,
  refusedCount,
  refusedRowsCsv,
  visibleRows,
  type ImportCheck,
  type Outcome,
} from '../../domain/peopleImportCheck';
import classes from './PeopleImport.module.css';

interface CheckStepProps {
  check: ImportCheck;
  moveOpenTasks: boolean;
  onMoveOpenTasks: (move: boolean) => void;
  /** Answers already given, by row: their rows offer a Change button. */
  decidedLines: ReadonlySet<number>;
  /** Opens "is this the same person?" at a row's line, or the first row to confirm. */
  onConfirm: (line?: number) => void;
}

type Filter = Outcome | 'all' | 'refused';

/** Rows drawn at once. The counts above the table always cover every row. */
const SHOWN = 200;

const STAT_ORDER: Outcome[] = ['new', 'update', 'linked', 'renamed', 'shared', 'confirm', 'unchanged'];

/** Outcomes most sources never have, shown only when a row does. */
const SHOWN_WHEN_PRESENT: ReadonlySet<Outcome> = new Set(['shared', 'confirm']);

/**
 * Step three: what importing would do, row by row, before anything is written.
 *
 * Refused rows are counted apart and can be downloaded, because they go back to
 * whoever owns the source; the rest of the import does not wait for them.
 */
export function CheckStep({ check, moveOpenTasks, onMoveOpenTasks, decidedLines, onConfirm }: CheckStepProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [shownSearch, setShownSearch] = useState('');
  const [, startTransition] = useTransition();
  const refused = refusedCount(check);
  const openTasks = openTasksOnRenames(check);
  const rows = visibleRows(check.rows, filter, shownSearch);
  const shows = (outcome: Outcome) => !SHOWN_WHEN_PRESENT.has(outcome) || countOf(check, outcome) > 0;
  const toConfirm = countOf(check, 'confirm');

  const download = () => {
    const blob = new Blob([refusedRowsCsv(check.rows)], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'people-not-imported.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <Stack gap="md">
      <div className={classes.stats}>
        {STAT_ORDER.filter(shows).map((outcome) => (
          <Stat key={outcome} label={OUTCOME_LABELS[outcome].label} value={countOf(check, outcome)} colour={OUTCOME_LABELS[outcome].colour} />
        ))}
        <Stat label="Refused" value={refused} colour={refused > 0 ? 'red' : 'gray'} />
      </div>

      {toConfirm > 0 && (
        <Alert
          color="orange"
          variant="light"
          radius="md"
          icon={<AlertTriangle size={16} />}
          title={`${toConfirm} ${toConfirm === 1 ? 'row may be somebody' : 'rows may be people'} another organization shares with you`}
        >
          <Stack gap="xs" align="flex-start">
            <Text size="sm">
              Each organization can have its own email for somebody, so Metis never links people by an email or a username alone.
              Confirm each one once; Metis then keeps your ID and email for them and finds them by those on every later import.
              Until then these rows are left out.
            </Text>
            <Button size="xs" variant="outline" color="orange" onClick={() => onConfirm()}>
              Review {toConfirm} {toConfirm === 1 ? 'row' : 'rows'}
            </Button>
          </Stack>
        </Alert>
      )}

      {countOf(check, 'renamed') > 0 && (
        <Alert color="violet" variant="light" radius="md" icon={<AlertTriangle size={16} />} title="Some people were renamed in your application">
          <Stack gap="xs">
            <Text size="sm">
              {openTasks > 0
                ? `Their old usernames have ${openTasks} open ${openTasks === 1 ? 'task' : 'tasks'}. Tasks name people by username, so they stay with the old name unless you move them.`
                : 'None of them has open tasks, so the rename moves nothing.'}
            </Text>
            {openTasks > 0 && (
              <Checkbox
                label="Move their open tasks to the new usernames"
                description="In the same transaction as the rename. Without it, those renames are skipped."
                checked={moveOpenTasks}
                onChange={(e) => onMoveOpenTasks(e.currentTarget.checked)}
              />
            )}
          </Stack>
        </Alert>
      )}

      <Group justify="space-between" gap="sm">
        <SegmentedControl
          size="xs"
          aria-label="Show rows"
          value={filter}
          onChange={(value) => setFilter(value as Filter)}
          data={[
            { value: 'all', label: `All ${check.read.toLocaleString()}` },
            { value: 'new', label: 'New' },
            { value: 'update', label: 'Update' },
            { value: 'renamed', label: 'Renamed' },
            ...(shows('shared') ? [{ value: 'shared', label: 'Shared' }] : []),
            ...(shows('confirm') ? [{ value: 'confirm', label: `Confirm ${toConfirm}` }] : []),
            { value: 'refused', label: `Refused ${refused}` },
          ]}
        />
        <Group gap="xs">
          <TextInput
            size="xs"
            aria-label="Search rows"
            placeholder="Search name, ID or email"
            leftSection={<Search size={14} />}
            value={search}
            onChange={(e) => {
              const value = e.currentTarget.value;
              setSearch(value);
              startTransition(() => setShownSearch(value));
            }}
          />
          <Button size="xs" variant="default" leftSection={<Download size={14} />} onClick={download} disabled={refused === 0}>
            Refused rows
          </Button>
        </Group>
      </Group>

      <div className={classes.tableWrap}>
        <Table stickyHeader striped highlightOnHover verticalSpacing={6} fz="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th w={60}>Lines</Table.Th>
              <Table.Th w={130}>Result</Table.Th>
              <Table.Th>Username</Table.Th>
              <Table.Th>External ID</Table.Th>
              <Table.Th>What happens</Table.Th>
              <Table.Th w={90} />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.slice(0, SHOWN).map((row) => (
              <Fragment key={`${row.line}-${row.outcome}`}>
                <Table.Tr>
                  <Table.Td c="dimmed" ff="monospace">{linesOf(row)}</Table.Td>
                  <Table.Td>
                    <Badge variant="light" color={OUTCOME_LABELS[row.outcome]?.colour ?? 'gray'} styles={{ label: { overflow: 'visible' } }} title={OUTCOME_LABELS[row.outcome]?.hint}>
                      {OUTCOME_LABELS[row.outcome]?.label ?? row.outcome}
                    </Badge>
                  </Table.Td>
                  <Table.Td fw={600}>{row.username || '—'}</Table.Td>
                  <Table.Td ff="monospace">{row.external_id || '—'}</Table.Td>
                  <Table.Td c={row.outcome === 'invalid' || row.outcome === 'conflict' ? 'red' : 'dimmed'}>
                    {row.detail || (row.display_name ? `${row.display_name}${row.email ? `, ${row.email}` : ''}` : '')}
                  </Table.Td>
                  <Table.Td>
                    {row.outcome === 'confirm' && row.candidate && (
                      <Button size="compact-xs" variant="outline" color="orange" onClick={() => onConfirm(row.line)}>Confirm</Button>
                    )}
                    {row.outcome !== 'confirm' && decidedLines.has(row.line) && (
                      <Button size="compact-xs" variant="default" onClick={() => onConfirm(row.line)}>Change</Button>
                    )}
                  </Table.Td>
                </Table.Tr>
                {(row.positions?.length ?? 0) > 1 &&
                  row.positions?.map((position, i) => (
                    <Table.Tr key={`${row.line}-position-${i}`}>
                      <Table.Td c="dimmed" ff="monospace">{row.lines?.[i] ?? ''}</Table.Td>
                      <Table.Td />
                      <Table.Td colSpan={3}>
                        <Group gap="xs" wrap="nowrap">
                          <Text size="sm">{positionText(position)}</Text>
                          {position.main && <Badge size="xs" variant="light" color="gray">Main</Badge>}
                        </Group>
                      </Table.Td>
                      <Table.Td />
                    </Table.Tr>
                  ))}
              </Fragment>
            ))}
            {rows.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={6}>
                  <Text size="sm" c="dimmed" ta="center" py="md">No rows match.</Text>
                </Table.Td>
              </Table.Tr>
            )}
          </Table.Tbody>
        </Table>
      </div>
      {(rows.length > SHOWN || check.truncated === true) && (
        <Text size="xs" c="dimmed">
          Showing the first {Math.min(rows.length, SHOWN)} rows. Search or filter to find others; the totals above count every row.
        </Text>
      )}
    </Stack>
  );
}

function Stat({ label, value, colour }: { label: string; value: number; colour: string }) {
  return (
    <div className={classes.stat}>
      <Text size="xs" c="dimmed" fw={600}>{label}</Text>
      <Text size="xl" fw={800} c={value > 0 ? `${colour}.7` : 'dimmed'}>{value.toLocaleString()}</Text>
    </div>
  );
}
