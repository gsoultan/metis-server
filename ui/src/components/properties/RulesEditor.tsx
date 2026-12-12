import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Divider,
  Group,
  Modal,
  MultiSelect,
  Paper,
  ScrollArea,
  Select,
  Stack,
  Table,
  Tabs,
  TagsInput,
  Text,
  TextInput,
  Title,
  type ComboboxItem,
} from '@mantine/core';
import { AlertTriangle, ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';

import {
  conditionFor,
  describeWhen,
  describeWhere,
  kindOf,
  MATCH_OP_LABELS,
  MATCH_USERNAME,
  MAX_MATCH_CONDITIONS,
  MAX_MATCH_RULES,
  matchWarnings,
  outcomeHeadline,
  requestOpsFor,
  requestProblem,
  ruleListOf,
  withRules,
  type MatchOutcome,
  type MatchRule,
  type PeopleMatch,
  type PersonField,
  type RequestCondition,
  type RequestOp,
} from '../../domain/personFields';
import { processService } from '../../services/api';
import { errorMessage } from '../../services/shared/errors';
import { useAppStore } from '../../store/useAppStore';
import { ConditionRow } from './ConditionRow';

interface RulesEditorButtonProps {
  match: PeopleMatch;
  onChange: (match: PeopleMatch) => void;
  fields: readonly PersonField[];
  people: ComboboxItem[];
  label: string;
}

/** Opens the rules editor over the whole screen; Done writes the rules back to the step. */
export function RulesEditorButton({ match, onChange, fields, people, label }: RulesEditorButtonProps) {
  const [opened, setOpened] = useState(false);
  return (
    <>
      <Button size="compact-sm" variant="default" onClick={() => setOpened(true)}>
        {label}
      </Button>
      {opened && (
        <RulesEditor
          match={match}
          fields={fields}
          people={people}
          onClose={() => setOpened(false)}
          onDone={(next) => {
            onChange(next);
            setOpened(false);
          }}
        />
      )}
    </>
  );
}

let ruleKeys = 0;

/** A rule with a key that stays with it when it moves. */
function keyed(rule: MatchRule): { key: number; rule: MatchRule } {
  ruleKeys += 1;
  return { key: ruleKeys, rule };
}

interface RulesEditorProps {
  match: PeopleMatch;
  fields: readonly PersonField[];
  people: ComboboxItem[];
  onClose: () => void;
  onDone: (match: PeopleMatch) => void;
}

/**
 * The rules of a step, in order: when the request is like this, offer it to
 * people like that. Edited as a draft, so closing without Done changes
 * nothing, with a table of every rule beside the cards and a way to try the
 * rules on a request before deploying.
 */
export function RulesEditor({ match, fields, people, onClose, onDone }: RulesEditorProps) {
  // Each rule carries a key of its own, so moving one keeps its card's state
  // with it rather than with its place.
  const [entries, setEntries] = useState(() => {
    const listed = ruleListOf(match);
    return (listed.length > 0 ? listed.map((rule) => ({ ...rule })) : [{ where: [] }]).map(keyed);
  });
  const rules = entries.map((entry) => entry.rule);
  const draft = withRules(match, rules);
  const warnings = matchWarnings(draft);
  const setRule = (index: number, rule: MatchRule) =>
    setEntries(entries.map((entry, i) => (i === index ? { ...entry, rule } : entry)));
  const move = (index: number, by: number) => {
    const next = [...entries];
    const [entry] = next.splice(index, 1);
    next.splice(index + by, 0, entry);
    setEntries(next);
  };

  return (
    <Modal
      opened
      onClose={onClose}
      withCloseButton={false}
      fullScreen
      padding={0}
      radius={0}
      aria-label="Who gets this step"
      styles={{
        content: { display: 'flex', flexDirection: 'column', backgroundColor: 'var(--app-surface-subtle)' },
        body: { flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', padding: 0 },
      }}
    >
      <Box px="xl" py="md" style={{ borderBottom: '1px solid var(--mantine-color-default-border)' }}>
        <Group justify="space-between" wrap="nowrap">
          <Stack gap={2}>
            <Title order={3}>Who gets this step</Title>
            <Text size="sm" c="dimmed">
              {(match.pick ?? 'first') === 'all'
                ? 'Everyone any rule finds is offered the task.'
                : 'Rules are tried from the top. The first that is for the request and finds somebody chooses.'}
            </Text>
          </Stack>
          <Group gap="sm" wrap="nowrap">
            <Button variant="default" onClick={onClose}>
              Cancel
            </Button>
            <Button color="indigo" onClick={() => onDone(draft)}>
              Done
            </Button>
          </Group>
        </Group>
      </Box>

      <Group align="stretch" wrap="nowrap" gap={0} style={{ flex: 1, minHeight: 0 }}>
        <Box style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <Tabs defaultValue="rules" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
            <Tabs.List px="xl">
              <Tabs.Tab value="rules">Rules</Tabs.Tab>
              <Tabs.Tab value="table">Table</Tabs.Tab>
            </Tabs.List>
            <ScrollArea style={{ flex: 1 }} px="xl" py="md">
              <Tabs.Panel value="rules">
                <Stack gap="md" maw={880}>
                  {warnings.length > 0 && (
                    <Alert color="yellow" variant="light" title="Worth a look">
                      <Stack gap={4}>
                        {warnings.map((warning) => (
                          <Text key={warning} size="sm">{warning}</Text>
                        ))}
                      </Stack>
                    </Alert>
                  )}
                  {entries.map(({ key, rule }, index) => (
                    <RuleCard
                      key={key}
                      index={index}
                      count={rules.length}
                      rule={rule}
                      fields={fields}
                      people={people}
                      onChange={(next) => setRule(index, next)}
                      onMove={(by) => move(index, by)}
                      onRemove={() => setEntries(entries.filter((_, i) => i !== index))}
                    />
                  ))}
                  <Group>
                    <Button
                      variant="light"
                      leftSection={<Plus size={14} />}
                      onClick={() => setEntries([...entries, keyed({ where: [] })])}
                      disabled={rules.length >= MAX_MATCH_RULES}
                    >
                      Add a rule
                    </Button>
                  </Group>
                </Stack>
              </Tabs.Panel>
              <Tabs.Panel value="table">
                <RulesTable rules={rules} fields={fields} team={match.team} />
              </Tabs.Panel>
            </ScrollArea>
          </Tabs>
        </Box>
        <Box w={380} p="lg" style={{ borderLeft: '1px solid var(--mantine-color-default-border)', overflowY: 'auto' }}>
          <TryIt match={draft} people={people} />
        </Box>
      </Group>
    </Modal>
  );
}

interface RuleCardProps {
  index: number;
  count: number;
  rule: MatchRule;
  fields: readonly PersonField[];
  people: ComboboxItem[];
  onChange: (rule: MatchRule) => void;
  onMove: (by: number) => void;
  onRemove: () => void;
}

function RuleCard({ index, count, rule, fields, people, onChange, onMove, onRemove }: RuleCardProps) {
  const number = index + 1;
  const when = rule.when ?? [];
  const where = rule.where ?? [];
  const fieldOptions: ComboboxItem[] = [
    ...fields.map((field) => ({ value: field.key, label: field.label })),
    { value: MATCH_USERNAME, label: 'Username' },
  ];
  const addWhere = () => {
    const used = new Set(where.map((condition) => condition.field));
    const next = fields.find((field) => !used.has(field.key))?.key ?? fields[0]?.key ?? MATCH_USERNAME;
    onChange({ ...rule, where: [...where, conditionFor(next, fields)] });
  };

  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="sm">
        <Group justify="space-between" wrap="nowrap">
          <Group gap="xs" wrap="nowrap" style={{ flex: 1 }}>
            <Badge variant="light" color="indigo">{number}</Badge>
            <TextInput
              aria-label={`Name of rule ${number}`}
              placeholder={`Rule ${number}, e.g. Large amounts`}
              value={rule.name ?? ''}
              onChange={(event) => onChange({ ...rule, name: event.currentTarget.value || undefined })}
              style={{ flex: 1 }}
            />
          </Group>
          <Group gap={4} wrap="nowrap">
            <ActionIcon variant="subtle" aria-label={`Move rule ${number} up`} disabled={index === 0} onClick={() => onMove(-1)}>
              <ArrowUp size={16} />
            </ActionIcon>
            <ActionIcon
              variant="subtle"
              aria-label={`Move rule ${number} down`}
              disabled={index === count - 1}
              onClick={() => onMove(1)}
            >
              <ArrowDown size={16} />
            </ActionIcon>
            <ActionIcon variant="subtle" color="red" aria-label={`Remove rule ${number}`} disabled={count === 1} onClick={onRemove}>
              <Trash2 size={16} />
            </ActionIcon>
          </Group>
        </Group>

        <Text size="sm" fw={500}>When</Text>
        {when.length === 0 && <Text size="xs" c="dimmed">Every request.</Text>}
        {when.map((condition, i) => (
          <RequestRow
            key={i}
            label={`${number}.${i + 1}`}
            condition={condition}
            fields={fields}
            onChange={(next) => onChange({ ...rule, when: when.map((c, j) => (j === i ? next : c)) })}
            onRemove={() => onChange({ ...rule, when: when.filter((_, j) => j !== i) })}
          />
        ))}
        <Group>
          <Button
            size="compact-xs"
            variant="light"
            leftSection={<Plus size={12} />}
            disabled={when.length >= MAX_MATCH_CONDITIONS}
            onClick={() => onChange({ ...rule, when: [...when, { variable: '', op: 'is' }] })}
          >
            Add a condition on the request
          </Button>
        </Group>

        <Divider />
        <Text size="sm" fw={500}>Offer to</Text>
        {where.map((condition, i) => (
          <ConditionRow
            key={i}
            index={i}
            condition={condition}
            fields={fields}
            fieldOptions={fieldOptions}
            people={people}
            onChange={(next) => onChange({ ...rule, where: where.map((c, j) => (j === i ? next : c)) })}
            onRemove={() => onChange({ ...rule, where: where.filter((_, j) => j !== i) })}
          />
        ))}
        <Group>
          <Button
            size="compact-xs"
            variant="light"
            leftSection={<Plus size={12} />}
            disabled={where.length >= MAX_MATCH_CONDITIONS}
            onClick={addWhere}
          >
            Add a condition on the person
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}

interface RequestRowProps {
  label: string;
  condition: RequestCondition;
  fields: readonly PersonField[];
  onChange: (condition: RequestCondition) => void;
  onRemove: () => void;
}

/** One condition on the request: a process value, or a field of the starter. */
function RequestRow({ label, condition, fields, onChange, onRemove }: RequestRowProps) {
  const source = condition.starter !== undefined ? 'starter' : 'variable';
  const kind = source === 'starter' ? kindOf(condition.starter ?? '', fields) ?? 'text' : 'variable';
  const ops = requestOpsFor(kind);
  const field = fields.find((candidate) => candidate.key === condition.starter);
  const problem = requestProblem(condition, fields);

  return (
    <Paper withBorder p="sm" radius="md">
      <Stack gap="xs">
        <Group gap="xs" wrap="nowrap" align="center">
          <Select
            aria-label={`What condition ${label} reads`}
            data={[
              { value: 'variable', label: 'A process value' },
              { value: 'starter', label: "The starter's" },
            ]}
            value={source}
            onChange={(value) =>
              onChange(value === 'starter' ? { starter: fields[0]?.key ?? MATCH_USERNAME, op: 'is' } : { variable: '', op: 'is' })
            }
            allowDeselect={false}
            w={160}
          />
          {source === 'variable' ? (
            <TextInput
              aria-label={`Process value of condition ${label}`}
              placeholder="e.g. amount"
              value={condition.variable ?? ''}
              onChange={(event) => onChange({ ...condition, variable: event.currentTarget.value.trim() })}
              style={{ flex: 1 }}
            />
          ) : (
            <Select
              aria-label={`Starter's field of condition ${label}`}
              data={[...fields.map((f) => ({ value: f.key, label: f.label })), { value: MATCH_USERNAME, label: 'Username' }]}
              value={condition.starter ?? null}
              onChange={(value) => value && onChange({ starter: value, op: requestOpsFor(kindOf(value, fields) ?? 'text')[0] })}
              allowDeselect={false}
              searchable
              style={{ flex: 1 }}
            />
          )}
          <Select
            aria-label={`Test of condition ${label}`}
            data={ops.map((op) => ({ value: op, label: MATCH_OP_LABELS[op] }))}
            value={ops.includes(condition.op) ? condition.op : ops[0]}
            onChange={(value) => value && onChange({ ...condition, op: value as RequestOp, values: undefined, to: undefined })}
            allowDeselect={false}
            w={150}
          />
          <ActionIcon variant="subtle" color="red" size="sm" aria-label={`Remove condition ${label}`} onClick={onRemove}>
            <Trash2 size={14} />
          </ActionIcon>
        </Group>

        {(condition.op === 'is' || condition.op === 'at_least' || condition.op === 'above' || condition.op === 'below' || condition.op === 'between') &&
          (kind === 'choice' && condition.op !== 'between' ? (
            <Select
              aria-label={`Value of condition ${label}`}
              placeholder="Choose"
              data={field?.options ?? []}
              value={condition.value ?? null}
              onChange={(value) => onChange({ ...condition, value: value ?? '' })}
              searchable
            />
          ) : (
            <Group gap="xs" grow wrap="nowrap">
              <TextInput
                aria-label={`Value of condition ${label}`}
                placeholder={condition.op === 'is' ? 'e.g. annual' : 'e.g. 100,000,000'}
                value={condition.value ?? ''}
                onChange={(event) => onChange({ ...condition, value: event.currentTarget.value })}
              />
              {condition.op === 'between' && (
                <TextInput
                  aria-label={`Upper value of condition ${label}`}
                  placeholder="to"
                  value={condition.to ?? ''}
                  onChange={(event) => onChange({ ...condition, to: event.currentTarget.value })}
                />
              )}
            </Group>
          ))}

        {condition.op === 'one_of' &&
          (kind === 'choice' ? (
            <MultiSelect
              aria-label={`Values of condition ${label}`}
              data={field?.options ?? []}
              value={condition.values ?? []}
              onChange={(values) => onChange({ ...condition, values })}
              searchable
            />
          ) : (
            <TagsInput
              aria-label={`Values of condition ${label}`}
              placeholder="Type a value and press Enter"
              value={condition.values ?? []}
              onChange={(values) => onChange({ ...condition, values })}
            />
          ))}

        {problem && <Text size="xs" c="red">{problem}</Text>}
      </Stack>
    </Paper>
  );
}

/** Every rule on one row: the shape of the whole decision at a glance. */
export function RulesTable({ rules, fields, team }: { rules: MatchRule[]; fields: readonly PersonField[]; team?: string }) {
  return (
    <Table striped withTableBorder maw={1100}>
      <Table.Thead>
        <Table.Tr>
          <Table.Th w={40}>#</Table.Th>
          <Table.Th>Rule</Table.Th>
          <Table.Th>When</Table.Th>
          <Table.Th>Offer to</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {rules.map((rule, index) => (
          <Table.Tr key={index}>
            <Table.Td>{index + 1}</Table.Td>
            <Table.Td>{rule.name || `Rule ${index + 1}`}</Table.Td>
            <Table.Td>{describeWhen(rule.when, fields)}</Table.Td>
            <Table.Td>{describeWhere(rule.where ?? [], fields, team)}</Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}

/** The process values a request in Try it carries, typed as name and value. */
interface TrialValue {
  name: string;
  value: string;
}

/** A typed value as the engine would see it: a number when it reads as one. */
function trialVariables(values: TrialValue[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const { name, value } of values) {
    if (!name.trim()) continue;
    const trimmed = value.trim();
    const number = Number(trimmed.replace(/[,_\s]/g, ''));
    out[name.trim()] = trimmed !== '' && Number.isFinite(number) ? number : trimmed;
  }
  return out;
}

/**
 * Who the rules would offer the step to for a request by somebody, with the
 * values it carries. Nothing is offered: the engine reads the rules against
 * People as it is now.
 */
function TryIt({ match, people }: { match: PeopleMatch; people: ComboboxItem[] }) {
  const projectId = useAppStore((state) => state.currentProjectId);
  const [starter, setStarter] = useState<string | null>(null);
  const [values, setValues] = useState<TrialValue[]>([{ name: '', value: '' }]);
  const trial = useMutation({
    mutationFn: () =>
      processService.previewPeopleMatch(projectId ?? '', match, starter ?? '', trialVariables(values)),
  });
  const usesVariables = ruleListOf(match).some(
    (rule) => (rule.when ?? []).some((c) => c.variable) || (rule.where ?? []).some((c) => c.variable),
  );

  return (
    <Stack gap="sm">
      <Title order={4}>Try it</Title>
      <Text size="sm" c="dimmed">
        Who would get this step for a request like this one, against People as it is now. Nothing is sent to anybody.
      </Text>
      <Select
        label="Started by"
        placeholder="Choose a person"
        data={people}
        value={starter}
        onChange={setStarter}
        searchable
        clearable
      />
      {(usesVariables || values.some((v) => v.name)) && <Text size="sm" fw={500}>Values in the request</Text>}
      {values.map((entry, index) => (
        <Group key={index} gap="xs" wrap="nowrap" grow>
          <TextInput
            aria-label={`Name of value ${index + 1}`}
            placeholder="e.g. amount"
            value={entry.name}
            onChange={(event) =>
              setValues(values.map((v, i) => (i === index ? { ...v, name: event.currentTarget.value } : v)))
            }
          />
          <TextInput
            aria-label={`Value ${index + 1}`}
            placeholder="e.g. 5000"
            value={entry.value}
            onChange={(event) =>
              setValues(values.map((v, i) => (i === index ? { ...v, value: event.currentTarget.value } : v)))
            }
          />
        </Group>
      ))}
      <Group>
        <Button size="compact-xs" variant="subtle" leftSection={<Plus size={12} />} onClick={() => setValues([...values, { name: '', value: '' }])}>
          Add a value
        </Button>
      </Group>
      <Button onClick={() => trial.mutate()} loading={trial.isPending} disabled={!projectId}>
        Try it
      </Button>
      {trial.isError && (
        <Alert color="red" variant="light" icon={<AlertTriangle size={16} />}>
          {errorMessage(trial.error, 'The rules could not be tried.')}
        </Alert>
      )}
      {trial.data && !trial.isError && <TrialOutcome outcome={trial.data} />}
    </Stack>
  );
}

function TrialOutcome({ outcome }: { outcome: MatchOutcome }) {
  const found = outcome.usernames ?? [];
  return (
    <Paper withBorder p="sm" radius="md">
      <Stack gap={6}>
        {found.length > 0 ? (
          <>
            <Text size="sm" fw={500}>{outcomeHeadline(outcome)}</Text>
            {outcome.rule_number ? (
              <Text size="xs" c="dimmed">
                Chosen by rule {outcome.rule_number}
                {outcome.rule_name ? ` (${outcome.rule_name})` : ''}: {outcome.rule}
              </Text>
            ) : (
              outcome.rule && <Text size="xs" c="dimmed">{outcome.rule}</Text>
            )}
          </>
        ) : (
          <>
            <Text size="sm" fw={500}>{outcomeHeadline(outcome)}</Text>
            {outcome.nobody && <Text size="xs" c="dimmed">{outcome.nobody}</Text>}
          </>
        )}
        {(outcome.tried ?? []).map((tried) => (
          <Text key={tried.number} size="xs" c="dimmed">
            Rule {tried.number}
            {tried.name ? ` (${tried.name})` : ''}: {tried.why}
          </Text>
        ))}
      </Stack>
    </Paper>
  );
}
