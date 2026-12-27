import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Modal,
  Select,
  Stack,
  Switch,
  TagsInput,
  Table,
  Text,
  Textarea,
  TextInput,
  ThemeIcon,
  Tooltip,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { AlertTriangle, ListChecks, Lock, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import {
  FIELD_VISIBILITY_LABELS,
  fieldProblem,
  isRestricted,
  keyFromLabel,
  optionsFromText,
  PERSON_FIELD_KIND_LABELS,
  PERSON_FIELD_KINDS,
  type FieldVisibility,
  type FieldVisibilityWho,
  type PersonField,
  type PersonFieldKind,
} from '../domain/personFields';
import { hasRole } from '../domain/access';
import { PRIVILEGED_ROLE } from '../domain/roles';
import { useViewerAccess } from '../hooks/useViewerAccess';
import {
  type PersonFieldsScope,
  useDeletePersonField,
  usePersonFields,
  useSavePersonField,
} from '../hooks/usePersonFields';
import { errorMessage } from '../services/shared/errors';

type Draft = {
  /** Set when the field already exists: its key cannot change. */
  existing: boolean;
  key: string;
  /** Whether the key was typed rather than made from the label. */
  keyTyped: boolean;
  label: string;
  kind: PersonFieldKind;
  options: string;
  position: number;
  who: FieldVisibilityWho;
  /** The roles that may read the values when who is "roles". */
  roles: string[];
  showInMatches: boolean;
};

const emptyDraft = (position: number): Draft => ({
  existing: false,
  key: '',
  keyTyped: false,
  label: '',
  kind: 'text',
  options: '',
  position,
  who: 'everyone',
  roles: [],
  showInMatches: false,
});

/** The visibility a draft asks for, or undefined so the field keeps its own. */
function visibilityOf(draft: Draft, canSet: boolean): FieldVisibility | undefined {
  if (!canSet) return undefined;
  return {
    who: draft.who,
    roles: draft.who === 'roles' ? draft.roles.map((role) => role.trim()).filter(Boolean) : [],
    show_in_matches: draft.showInMatches,
  };
}

/**
 * The facts the organization keeps about its people: a department, a grade, a
 * unit. They are the organization's, so every project shares them; a
 * project's People page and the organization's Person fields page show the
 * same list.
 *
 * A step can be offered to the people whose facts match, so these are defined
 * once here rather than typed into each process. A field's key is what a
 * process refers to it by, so it cannot change once the field exists; its name
 * and, for a choice, its options can.
 */
export function PersonFields({ scope = 'project' }: { scope?: PersonFieldsScope }) {
  const { data: fields = [], isLoading, error } = usePersonFields(scope);
  const save = useSavePersonField(scope);
  const remove = useDeletePersonField(scope);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [removing, setRemoving] = useState<PersonField | null>(null);
  // Who may read a field's values is an administrator's choice: a designer
  // saving a field leaves it as it is.
  const canSetVisibility = hasRole(useViewerAccess(), PRIVILEGED_ROLE);

  const edit = (field: PersonField) =>
    setDraft({
      existing: true,
      key: field.key,
      keyTyped: true,
      label: field.label,
      kind: field.kind,
      options: (field.options ?? []).join('\n'),
      position: field.position ?? 0,
      who: field.visibility?.who ?? 'everyone',
      roles: field.visibility?.roles ?? [],
      showInMatches: field.visibility?.show_in_matches ?? false,
    });

  const candidate = draft && {
    key: draft.key,
    label: draft.label.trim(),
    kind: draft.kind,
    options: draft.kind === 'choice' ? optionsFromText(draft.options) : [],
    position: draft.position,
    visibility: visibilityOf(draft, canSetVisibility),
  };
  const problem = candidate
    ? (fieldProblem(candidate) ??
      (candidate.visibility?.who === 'roles' && (candidate.visibility.roles ?? []).length === 0
        ? 'Name at least one role that may read the values.'
        : null))
    : null;

  const submit = () => {
    if (!candidate || problem) return;
    save.mutate(candidate, {
      onSuccess: () => {
        notifications.show({ title: 'Field saved', message: `${candidate.label} is saved.`, color: 'teal' });
        setDraft(null);
      },
    });
  };

  return (
    <Card withBorder radius="lg" p="lg">
      <Stack gap="md">
        <Group justify="space-between" align="flex-start">
          <Group gap="sm">
            <ThemeIcon variant="light" color="indigo" size="lg" radius="md">
              <ListChecks size={18} />
            </ThemeIcon>
            <Stack gap={0}>
              <Text fw={700}>Person fields</Text>
              <Text size="xs" c="dimmed">
                What this organization knows about its people, shared by every project. A step can be offered to
                the people who match.
              </Text>
            </Stack>
          </Group>
          <Button
            size="compact-sm"
            variant="light"
            leftSection={<Plus size={14} />}
            onClick={() => setDraft(emptyDraft(fields.length))}
          >
            Add field
          </Button>
        </Group>

        {error && (
          <Alert color="red" icon={<AlertTriangle size={16} />} radius="md">
            <Text size="sm">{errorMessage(error, 'The fields could not be loaded.')}</Text>
          </Alert>
        )}

        {!isLoading && fields.length === 0 && !error && (
          <Alert color="gray" variant="light" radius="md">
            <Text size="sm">
              No fields yet. Add one, like a department, a location or a grade, then give people their values here or
              in an import.
            </Text>
          </Alert>
        )}

        {fields.length > 0 && (
          <Table verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Field</Table.Th>
                <Table.Th>Kind</Table.Th>
                <Table.Th>Choices</Table.Th>
                <Table.Th ta="right">Actions</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {fields.map((field) => (
                <Table.Tr key={field.key}>
                  <Table.Td>
                    <Stack gap={0}>
                      <Group gap={6} wrap="nowrap">
                        <Text size="sm" fw={600}>{field.label}</Text>
                        {isRestricted(field.visibility) && field.visibility?.who && (
                          <Tooltip label={`Values shown to: ${FIELD_VISIBILITY_LABELS[field.visibility.who]}`}>
                            <Badge size="xs" variant="light" color="gray" leftSection={<Lock size={10} />}>
                              Restricted
                            </Badge>
                          </Tooltip>
                        )}
                      </Group>
                      <Text size="xs" c="dimmed" ff="monospace">{field.key}</Text>
                    </Stack>
                  </Table.Td>
                  <Table.Td>
                    <Badge size="sm" variant="light" color="gray">
                      {PERSON_FIELD_KIND_LABELS[field.kind]?.label ?? field.kind}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Text size="xs" c="dimmed" lineClamp={2}>
                      {field.kind === 'choice' ? (field.options ?? []).join(' · ') : '—'}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Group justify="flex-end" gap="xs" wrap="nowrap">
                      <Button size="compact-xs" variant="subtle" onClick={() => edit(field)}>Edit</Button>
                      <Tooltip label="Removes the field and everybody's value for it">
                        <ActionIcon
                          aria-label={`Remove ${field.label}`}
                          variant="subtle"
                          color="red"
                          onClick={() => setRemoving(field)}
                        >
                          <Trash2 size={14} />
                        </ActionIcon>
                      </Tooltip>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Stack>

      <Modal
        opened={draft !== null}
        onClose={() => setDraft(null)}
        radius="md"
        title={<Text fw={700}>{draft?.existing ? `Edit ${draft.label}` : 'New field'}</Text>}
      >
        {draft && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <Stack gap="md">
              <TextInput
                label="Name"
                placeholder="e.g. Department"
                value={draft.label}
                onChange={(event) => {
                  const label = event.currentTarget.value;
                  setDraft({ ...draft, label, key: draft.keyTyped ? draft.key : keyFromLabel(label) });
                }}
                data-autofocus
              />
              <TextInput
                label="Key"
                description={
                  draft.existing
                    ? 'Processes refer to the field by its key, so it cannot change.'
                    : 'What processes and imports call it. It cannot change once saved.'
                }
                value={draft.key}
                onChange={(event) => setDraft({ ...draft, key: event.currentTarget.value, keyTyped: true })}
                disabled={draft.existing}
                ff="monospace"
              />
              <Select
                label="Kind"
                description={PERSON_FIELD_KIND_LABELS[draft.kind].hint}
                data={PERSON_FIELD_KINDS.map((kind) => ({ value: kind, label: PERSON_FIELD_KIND_LABELS[kind].label }))}
                value={draft.kind}
                onChange={(kind) => kind && setDraft({ ...draft, kind: kind as PersonFieldKind })}
                allowDeselect={false}
                comboboxProps={{ withinPortal: true }}
              />
              {draft.kind === 'choice' && (
                <Textarea
                  label="Choices"
                  description="One per line, lowest first. “At least” reads this order."
                  placeholder={'Staff\nSupervisor\nManager\nDirector'}
                  autosize
                  minRows={4}
                  maxRows={10}
                  value={draft.options}
                  onChange={(event) => setDraft({ ...draft, options: event.currentTarget.value })}
                />
              )}
              {canSetVisibility && (
                <Select
                  label="Who can see the values"
                  description="Rules still use the values. People who may not see them see that a rule used the field, not what it holds."
                  data={(Object.keys(FIELD_VISIBILITY_LABELS) as FieldVisibilityWho[]).map((who) => ({
                    value: who,
                    label: FIELD_VISIBILITY_LABELS[who],
                  }))}
                  value={draft.who}
                  onChange={(who) => who && setDraft({ ...draft, who: who as FieldVisibilityWho })}
                  allowDeselect={false}
                  comboboxProps={{ withinPortal: true }}
                />
              )}
              {canSetVisibility && draft.who === 'roles' && (
                <TagsInput
                  label="Roles"
                  description="Press Enter after each."
                  placeholder="HR"
                  value={draft.roles}
                  onChange={(roles) => setDraft({ ...draft, roles })}
                  splitChars={[',', ';']}
                  comboboxProps={{ withinPortal: true }}
                />
              )}
              {canSetVisibility && draft.who !== 'everyone' && (
                <Switch
                  label="Show the values when saying who a task went to"
                  checked={draft.showInMatches}
                  onChange={(event) => setDraft({ ...draft, showInMatches: event.currentTarget.checked })}
                />
              )}
              {problem && draft.label.trim() !== '' && (
                <Text size="xs" c="red">{problem}</Text>
              )}
              <Group justify="flex-end">
                <Button variant="default" onClick={() => setDraft(null)}>Cancel</Button>
                <Button type="submit" loading={save.isPending} disabled={problem !== null}>
                  Save field
                </Button>
              </Group>
            </Stack>
          </form>
        )}
      </Modal>

      <Modal
        opened={removing !== null}
        onClose={() => setRemoving(null)}
        radius="md"
        title={<Text fw={700}>Remove {removing?.label}</Text>}
      >
        <Stack gap="md">
          <Text size="sm">
            Everybody's value for {removing?.label} is removed with it, in every project of the organization.
          </Text>
          <Text size="sm" c="dimmed">
            A deployed process whose steps match people on this field will offer those steps to its fallback team, or
            to the operators, until it is changed.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setRemoving(null)}>Cancel</Button>
            <Button
              color="red"
              loading={remove.isPending}
              onClick={() => {
                if (!removing) return;
                remove.mutate(removing.key, { onSettled: () => setRemoving(null) });
              }}
            >
              Remove
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Card>
  );
}
