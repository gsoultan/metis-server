import { Alert, Button, Card, Group, Modal, MultiSelect, Radio, Stack, Text, ThemeIcon } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Target } from 'lucide-react';
import { useMemo, useState } from 'react';

import { scopeSummary, type PeopleScope, type PeopleScopeImpact, type PeopleScopeMode } from '../../domain/peopleScope';
import { useCurrentNames } from '../../hooks/useCurrentNames';
import { usePeopleScope, usePreviewPeopleScope, useSetPeopleScope } from '../../hooks/usePeopleScope';
import { useUnits } from '../../hooks/useUnits';
import { errorMessage } from '../../services/shared/errors';

/**
 * Says who the project can give work to, and lets an administrator change it.
 *
 * People belong to the organization; a project only picks its share of them.
 * So this is a setting on the People page, not a second list of people.
 */
export function ProjectPeopleScope({ canChange }: { canChange: boolean }) {
  const { data: scope } = usePeopleScope();
  const units = useUnits().data ?? [];
  const names = useCurrentNames();
  const [editing, setEditing] = useState(false);
  const unitName = useMemo(() => {
    const byId = new Map(units.map((unit) => [unit.id, unit.name]));
    return (id: string) => byId.get(id);
  }, [units]);

  if (!scope) return null;

  return (
    <Card withBorder radius="lg" p="md" bg="var(--mantine-color-indigo-light)">
      <Group justify="space-between" wrap="nowrap">
        <Group gap="sm" wrap="nowrap">
          <ThemeIcon variant="light" color="indigo" radius="md" size="lg"><Target size={18} /></ThemeIcon>
          <Stack gap={2}>
            <Text fw={600} size="sm">{`${names.project} gives work to ${scopeSummary(scope, unitName)}`}</Text>
            <Text size="xs" c="dimmed">
              People belong to {names.organization}. Each project picks who it can give work to: everyone, people in chosen units, or people picked by name.
            </Text>
          </Stack>
        </Group>
        {canChange && <Button variant="default" onClick={() => setEditing(true)}>Change</Button>}
      </Group>
      {editing && <ScopeDialog scope={scope} project={names.project} organization={names.organization} onClose={() => setEditing(false)} />}
    </Card>
  );
}

function ScopeDialog({ scope, project, organization, onClose }: { scope: PeopleScope; project: string; organization: string; onClose: () => void }) {
  const units = useUnits().data ?? [];
  const [mode, setMode] = useState<PeopleScopeMode>(scope.mode);
  const [chosen, setChosen] = useState<string[]>(scope.groups);
  const [impact, setImpact] = useState<PeopleScopeImpact | null>(null);
  const preview = usePreviewPeopleScope();
  const save = useSetPeopleScope();
  const next: PeopleScope = { mode, groups: chosen, people: scope.people };

  const check = (changed: PeopleScope) => {
    setImpact(null);
    preview.mutate(changed, {
      onSuccess: setImpact,
      onError: (error) => notifications.show({ title: 'Could not work out the change', message: errorMessage(error, 'Try again.'), color: 'red' }),
    });
  };

  return (
    <Modal opened onClose={onClose} radius="md" size="lg" title={<Text fw={700}>{`Who can ${project} give work to?`}</Text>}>
      <Stack gap="md">
        <Text size="sm" c="dimmed">Its inbox, its task assignments and the People sign-in reach only these people.</Text>
        <Radio.Group
          value={mode}
          onChange={(value) => {
            const changed = value as PeopleScopeMode;
            setMode(changed);
            check({ ...next, mode: changed });
          }}
        >
          <Stack gap="sm">
            <Radio value="everyone" label={`Everyone in ${organization}`} />
            <Radio value="groups" label="People in chosen units" description="And the people in the units inside them, plus anyone picked by name." />
            <Radio value="picked" label="People picked by name" description={`${scope.people.length} picked so far.`} />
          </Stack>
        </Radio.Group>
        {mode === 'groups' && (
          <MultiSelect
            label="Units"
            placeholder={chosen.length === 0 ? 'Choose units' : undefined}
            data={units.map((unit) => ({ value: unit.id, label: unit.kind ? `${unit.name} (${unit.kind})` : unit.name }))}
            value={chosen}
            onChange={(value) => {
              setChosen(value);
              check({ ...next, groups: value });
            }}
            searchable
            comboboxProps={{ withinPortal: true }}
          />
        )}
        {impact && (
          <Alert color={impact.left_out_count > 0 ? 'orange' : 'indigo'} variant="light" radius="md">
            <Text size="sm">
              {`${project} would give work to ${impact.after.toLocaleString()} ${impact.after === 1 ? 'person' : 'people'}`}
              {impact.added > 0 && `, ${impact.added} more than now`}
              {impact.left_out_count > 0 && `. ${impact.left_out_count} would be left out`}
              {impact.open_tasks > 0 && `, and their ${impact.open_tasks} open ${impact.open_tasks === 1 ? 'task stays' : 'tasks stay'} with them until somebody hands ${impact.open_tasks === 1 ? 'it' : 'them'} over`}
              .
            </Text>
            {impact.left_out.length > 0 && (
              <Text size="xs" c="dimmed" mt={4}>
                {`Left out: ${impact.left_out.slice(0, 8).map((p) => p.display_name || p.username).join(', ')}${impact.left_out_count > 8 ? ` and ${impact.left_out_count - 8} more` : ''}`}
              </Text>
            )}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>Cancel</Button>
          <Button
            color="indigo"
            loading={save.isPending}
            disabled={mode === 'groups' && chosen.length === 0 && scope.people.length === 0}
            onClick={() => save.mutate(next, { onSuccess: onClose })}
          >
            Save
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
