import { Badge, Button, Drawer, Group, Paper, Radio, Stack, Text } from '@mantine/core';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { decisionKey, type CheckedRow, type SharedDecisions } from '../../domain/peopleImportCheck';
import classes from './PeopleImport.module.css';

type Choice = 'same' | 'other' | 'later';

interface ConfirmSharedPanelProps {
  /** The rows to decide, in source order; empty closes the panel. */
  rows: CheckedRow[];
  /** The row to start at. */
  start: number;
  decisions: SharedDecisions;
  onClose: (decisions: SharedDecisions) => void;
}

/**
 * "Is this one of the people shared with you?", one row at a time.
 *
 * An email or a username in common is only a hint across organizations: each
 * organization can have its own address for somebody, and one name can be two
 * people. So nothing is linked until somebody here says so, once; after that
 * the organization's own ID for them finds them on every later import.
 */
export function ConfirmSharedPanel({ rows, start, decisions, onClose }: ConfirmSharedPanelProps) {
  const [at, setAt] = useState(start);
  const [answers, setAnswers] = useState<SharedDecisions>(decisions);
  const row = rows[at];
  const candidate = row?.candidate;
  const key = decisionKey(row?.username);
  const saved = answers[key];
  const [choice, setChoice] = useState<Choice>(saved ? (saved.same ? 'same' : 'other') : 'same');

  if (!row || !candidate) return null;

  const sameUsername = candidate.same_username === true;
  const sameEmail = !!row.email && !!candidate.email && row.email.trim().toLowerCase() === candidate.email.trim().toLowerCase();
  const name = candidate.display_name || candidate.username;

  const record = (): SharedDecisions => {
    const next = { ...answers };
    if (choice === 'later') delete next[key];
    else next[key] = { row, candidate, same: choice === 'same' };
    return next;
  };

  const go = (to: number) => {
    const next = record();
    setAnswers(next);
    if (to < 0 || to >= rows.length) {
      onClose(next);
      return;
    }
    setAt(to);
    const kept = next[decisionKey(rows[to].username)];
    setChoice(kept ? (kept.same ? 'same' : 'other') : 'same');
  };

  return (
    <Drawer
      opened
      onClose={() => onClose(answers)}
      position="right"
      size={520}
      radius="md"
      title={
        <Stack gap={2}>
          <Text fw={800} size="lg">Is this one of the people shared with you?</Text>
          <Text size="sm" c="dimmed">
            Line {row.line} of your source, and somebody {candidate.from.name} shares with your organization. {at + 1} of {rows.length}
          </Text>
        </Stack>
      }
    >
      <Stack gap="md">
        <Paper withBorder radius="md" p="md">
          <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb="xs">Your source, line {row.line}</Text>
          <Facts
            facts={[
              ['Name', row.display_name || '—'],
              ['Username', <Text key="u" span fw={700}>{row.username}</Text>],
              ['Email', row.email || '—'],
              ['Your ID', <Text key="i" span ff="monospace">{row.external_id || '—'}</Text>],
            ]}
          />
        </Paper>
        <Paper withBorder radius="md" p="md">
          <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb="xs">Shared by {candidate.from.name}</Text>
          <Facts
            facts={[
              ['Name', name],
              ['Username', <Text key="u" span fw={700}>{candidate.username} <Same same={sameUsername} /></Text>],
              [`Email at ${candidate.from.name}`, <Text key="e" span>{candidate.email || '—'} <Same same={sameEmail} /></Text>],
            ]}
          />
        </Paper>
        <Text size="sm" c="dimmed" component="div">
          <Badge variant="light" color="orange" mr={6}>same {candidate.hint}</Badge>
          A different email is normal: each organization can have its own address for somebody.
        </Text>

        <Radio.Group value={choice} onChange={(value) => setChoice(value as Choice)} aria-label="Is this the same person?">
          <Stack gap="sm">
            <ChoiceCard value="same" title="Yes, the same person">
              {name} joins this project and the teams in the row. Your organization keeps
              {row.external_id ? <> your ID <Text span ff="monospace">{row.external_id}</Text> and</> : ''} the email{' '}
              {row.email ? <b>{row.email}</b> : 'in the row'} for them, so the next import finds them without asking. Their name stays as{' '}
              {candidate.from.name} has it.
            </ChoiceCard>
            <ChoiceCard value="other" title="No, somebody else" disabled={sameUsername}>
              {sameUsername ? (
                <>Not possible while the username is the same: tasks name people by username. Change <b>{row.username}</b> in your source, then check again.</>
              ) : (
                <>Imported as a new person of your organization. {name} is left as they are.</>
              )}
            </ChoiceCard>
            <ChoiceCard value="later" title="Decide later">Leave this row out of this import.</ChoiceCard>
          </Stack>
        </Radio.Group>
        {!row.external_id && (
          <Text size="xs" c="dimmed">
            This source has no ID column, so the next import finds them by the email you keep for them. Map an ID in the Match step to find them even when the email changes.
          </Text>
        )}

        <Group justify="space-between">
          <Button variant="default" leftSection={<ChevronLeft size={16} />} disabled={at === 0} onClick={() => go(at - 1)}>
            Previous
          </Button>
          <Button rightSection={<ChevronRight size={16} />} onClick={() => go(at + 1)}>
            {at + 1 < rows.length ? 'Save and next' : 'Save and check again'}
          </Button>
        </Group>
      </Stack>
    </Drawer>
  );
}

function Facts({ facts }: { facts: [string, ReactNode][] }) {
  return (
    <div className={classes.facts}>
      {facts.map(([label, value]) => (
        <FactRow key={label} label={label} value={value} />
      ))}
    </div>
  );
}

function FactRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <>
      <Text size="sm" c="dimmed">{label}</Text>
      <Text size="sm" component="div">{value}</Text>
    </>
  );
}

function Same({ same }: { same: boolean }) {
  return (
    <Text span size="sm" fw={600} c={same ? 'green.7' : 'dimmed'}>
      {same ? 'same' : 'different'}
    </Text>
  );
}

function ChoiceCard({ value, title, disabled, children }: { value: Choice; title: string; disabled?: boolean; children: ReactNode }) {
  return (
    <Radio.Card value={value} p="md" radius="md" disabled={disabled} opacity={disabled ? 0.55 : 1}>
      <Group align="flex-start" gap="sm" wrap="nowrap">
        <Radio.Indicator disabled={disabled} />
        <Stack gap={2}>
          <Text fw={700} size="sm">{title}</Text>
          <Text size="xs" c="dimmed">{children}</Text>
        </Stack>
      </Group>
    </Radio.Card>
  );
}
