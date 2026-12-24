import {
  Alert,
  Button,
  Group,
  Paper,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  Text,
  type ComboboxItem,
} from '@mantine/core';
import { Plus } from 'lucide-react';

import {
  conditionFor,
  describeWhen,
  describeWhere,
  ESCALATION_CHOICES,
  matchWarnings,
  MATCH_USERNAME,
  MAX_MATCH_CONDITIONS,
  ruleListOf,
  type MatchCondition,
  type MatchPick,
  type MatchRule,
  type PeopleMatch,
  type PersonField,
  type StarterDetails,
} from '../../domain/personFields';
import { ConditionRow } from './ConditionRow';
import { RulesEditorButton } from './RulesEditor';

interface PeopleMatchFieldsProps {
  match: PeopleMatch;
  onChange: (match: PeopleMatch) => void;
  /** The facts the project keeps about its people. */
  fields: readonly PersonField[];
  /** Whether the fields are still loading, so "no fields" is not said too early. */
  fieldsLoading?: boolean;
  people: ComboboxItem[];
  teams: ComboboxItem[];
}

/**
 * "Offer it to the people who match": the conditions a person's details must
 * meet, read when the step is reached.
 *
 * The starter is left out and their details are read as they were at the
 * start unless the author says otherwise, which is what the engine does when
 * the rule does not say.
 */
export function PeopleMatchFields({ match, onChange, fields, fieldsLoading, people, teams }: PeopleMatchFieldsProps) {
  const fieldOptions: ComboboxItem[] = [
    ...fields.map((field) => ({ value: field.key, label: field.label })),
    { value: MATCH_USERNAME, label: 'Username' },
  ];
  const rules = ruleListOf(match);
  // One unnamed rule for every request is edited here; more, or one with
  // conditions on the request, is edited in the rules editor.
  const simple = !match.rules || match.rules.length === 0 || (match.rules.length === 1 && isPlainRule(match.rules[0]));
  const where = simple ? (match.rules?.[0]?.where ?? match.where) : [];
  const setWhere = (next: MatchCondition[]) =>
    onChange(match.rules && match.rules.length === 1 ? { ...match, rules: [{ ...match.rules[0], where: next }] } : { ...match, where: next });
  const setCondition = (index: number, condition: MatchCondition) =>
    setWhere(where.map((current, i) => (i === index ? condition : current)));
  const removeCondition = (index: number) => setWhere(where.filter((_, i) => i !== index));
  const addCondition = () => {
    const used = new Set(where.map((condition) => condition.field));
    const next = fields.find((field) => !used.has(field.key))?.key ?? fields[0]?.key ?? MATCH_USERNAME;
    setWhere([...where, conditionFor(next, fields)]);
  };
  const warnings = matchWarnings(match);
  const pick = match.pick ?? 'first';

  return (
    <Stack gap="sm">
      {!fieldsLoading && fields.length === 0 && (
        <Alert color="gray" variant="light" p="xs">
          <Text size="sm">
            This project keeps no details about its people yet. Add fields like a department or a grade on the People
            page, then come back to match on them.
          </Text>
        </Alert>
      )}

      {simple ? (
        <>
          {where.map((condition, index) => (
            <ConditionRow
              key={index}
              index={index}
              condition={condition}
              fields={fields}
              fieldOptions={fieldOptions}
              people={people}
              onChange={(next) => setCondition(index, next)}
              onRemove={() => removeCondition(index)}
            />
          ))}

          <Group justify="space-between">
            <Button
              size="compact-xs"
              variant="light"
              leftSection={<Plus size={12} />}
              onClick={addCondition}
              disabled={where.length >= MAX_MATCH_CONDITIONS}
            >
              Add a condition
            </Button>
            {where.length > 1 && <Text size="xs" c="dimmed">A person must meet every condition.</Text>}
          </Group>

          <Text size="sm" c="dimmed">
            Offered to: {describeWhere(where, fields, match.team)}.
          </Text>
        </>
      ) : (
        <RuleSummary rules={rules} fields={fields} team={match.team} pick={pick} />
      )}

      <RulesEditorButton
        match={match}
        onChange={onChange}
        fields={fields}
        people={people}
        label={simple ? 'Different people for different requests…' : 'Edit the rules'}
      />

      {warnings.length > 0 && (
        <Alert color="yellow" variant="light" p="xs" title="Worth a look">
          <Stack gap={4}>
            {warnings.map((warning) => (
              <Text key={warning} size="xs">{warning}</Text>
            ))}
          </Stack>
        </Alert>
      )}

      <MatchOptions match={match} onChange={onChange} teams={teams} />
    </Stack>
  );
}

/**
 * What a rule does beyond its conditions: whether the starter and earlier
 * deciders may get it, people away, which of the starter's details count, and
 * who gets it when nobody matches. Shared by the one list of filters and the
 * rules editor's summary.
 */
export function MatchOptions({ match, onChange, teams }: Pick<PeopleMatchFieldsProps, 'match' | 'onChange' | 'teams'>) {
  const rules = ruleListOf(match);
  const pick = match.pick ?? 'first';
  return (
    <Stack gap="sm">
      <Select
        label="Only people in this unit"
        placeholder="Anybody in the project"
        description="Whatever the filters find, the step goes only to people in this unit."
        data={teams}
        value={match.team || null}
        onChange={(value) => onChange({ ...match, team: value ?? undefined })}
        searchable
        clearable
      />

      {rules.length > 1 && (
        <Stack gap={4}>
          <Text size="sm" fw={500}>With several rules</Text>
          <SegmentedControl
            aria-label="Which rules offer the step"
            fullWidth
            value={pick}
            onChange={(value) =>
              onChange({ ...match, pick: value as MatchPick, ...(value === 'all' ? { escalate_after: undefined } : {}) })
            }
            data={[
              { label: 'The first rule that finds somebody', value: 'first' },
              { label: 'Everyone any rule finds', value: 'all' },
            ]}
          />
        </Stack>
      )}

      {rules.length > 1 && pick === 'first' && (
        <Select
          label="If nobody takes it"
          placeholder="It waits"
          description="Offer it to the next rule that finds somebody, and so on down the list."
          data={ESCALATION_CHOICES}
          value={match.escalate_after || null}
          onChange={(value) => onChange({ ...match, escalate_after: value ?? undefined })}
          clearable
        />
      )}

      <Switch
        label="Skip people who are away"
        description="Leave out anybody marked away on the People page. If everyone a rule finds is away, the next rule is tried."
        checked={match.skip_away ?? false}
        onChange={(event) => onChange({ ...match, skip_away: event.currentTarget.checked })}
      />

      <Stack gap={4}>
        <Text size="sm" fw={500}>The starter's details</Text>
        <SegmentedControl
          aria-label="Read the starter's details"
          fullWidth
          value={match.starter_details ?? 'at_start'}
          onChange={(value) => onChange({ ...match, starter_details: value as StarterDetails })}
          data={[
            { label: 'As they were at the start', value: 'at_start' },
            { label: 'As they are now', value: 'now' },
          ]}
        />
        <Text size="xs" c="dimmed">
          {(match.starter_details ?? 'at_start') === 'at_start'
            ? 'Somebody who moves department after starting a request keeps the approvers it started with.'
            : 'Read when this step is reached, so a move since the start changes who gets it.'}
        </Text>
      </Stack>

      <Switch
        label="The starter may get it too"
        description="Off: whoever started the run is never asked to approve their own request."
        checked={match.include_starter ?? false}
        onChange={(event) => onChange({ ...match, include_starter: event.currentTarget.checked })}
      />
      <Switch
        label="Leave out people who did an earlier step of this run"
        checked={match.exclude_deciders ?? false}
        onChange={(event) => onChange({ ...match, exclude_deciders: event.currentTarget.checked })}
      />
      <Select
        label="If nobody matches"
        placeholder="Operators take it"
        description="Also used when more than 200 people match. Without a team, the project's operators take it."
        data={teams}
        value={match.fallback_group || null}
        onChange={(value) => onChange({ ...match, fallback_group: value ?? '' })}
        searchable
        clearable
      />
    </Stack>
  );
}

/** A rule with no name and no conditions on the request: one list of conditions. */
function isPlainRule(rule: MatchRule): boolean {
  return !rule.name && (rule.when ?? []).length === 0;
}

interface RuleSummaryProps {
  rules: MatchRule[];
  fields: readonly PersonField[];
  team?: string;
  pick: MatchPick;
}

/** The rules in order, one line each, as the side panel shows them. */
export function RuleSummary({ rules, fields, team, pick }: RuleSummaryProps) {
  return (
    <Stack gap={6}>
      <Text size="xs" c="dimmed">
        {pick === 'all' ? 'Everyone any of these rules finds gets it.' : 'Tried in order; the first that finds somebody chooses.'}
      </Text>
      {rules.map((rule, index) => (
        <Paper key={index} withBorder p="xs" radius="md">
          <Text size="sm" fw={500}>
            {index + 1}. {rule.name || `Rule ${index + 1}`}
          </Text>
          <Text size="xs" c="dimmed">When: {describeWhen(rule.when, fields)}</Text>
          <Text size="xs">Offer to: {describeWhere(rule.where ?? [], fields, team)}</Text>
        </Paper>
      ))}
    </Stack>
  );
}
