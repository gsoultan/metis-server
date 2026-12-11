import { Alert, Button, Group, Modal, Select, Stack, Text, TextInput } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';

import { peopleOptions } from '../domain/assignmentDirectory';
import type { Participant } from '../domain/participantImport';
import { changedValues, type PersonField } from '../domain/personFields';
import { useParticipants } from '../hooks/useParticipants';
import { usePersonFields, useSetParticipantFields } from '../hooks/usePersonFields';

/**
 * A person's details: their value for each field the project keeps.
 *
 * Only the values that changed are sent, so a field somebody else set while
 * the dialog was open is left alone. An emptied value is cleared.
 */
export function ParticipantFields({ person, onClose }: { person: Participant | null; onClose: () => void }) {
  // Keyed on the person, so opening it for somebody else starts from their values.
  return person ? <FieldsDialog key={person.id} person={person} onClose={onClose} /> : null;
}

function FieldsDialog({ person, onClose }: { person: Participant; onClose: () => void }) {
  const before = person.fields ?? {};
  const [values, setValues] = useState<Record<string, string>>(before);
  const { data: fields = [], isLoading } = usePersonFields();
  const setFields = useSetParticipantFields();
  const name = person.display_name || person.username;
  const changed = changedValues(before, values);

  const save = () => {
    setFields.mutate(
      { id: person.id, fields: changed },
      {
        onSuccess: () => {
          notifications.show({ title: 'Details saved', message: `${name}'s details are saved.`, color: 'teal' });
          onClose();
        },
      },
    );
  };

  return (
    <Modal opened onClose={onClose} radius="md" title={<Text fw={700}>Details for {name}</Text>}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <Stack gap="md">
          {!isLoading && fields.length === 0 ? (
            <Alert color="gray" variant="light" radius="md">
              <Text size="sm">
                This project keeps no details about its people yet. Add a field, like a department or a grade, under
                Person fields on this page.
              </Text>
            </Alert>
          ) : (
            <Text size="sm">
              A step can be offered to the people whose details match, like everybody in the starter's department.
            </Text>
          )}
          {fields.map((field, index) => (
            <FieldInput
              key={field.key}
              field={field}
              value={values[field.key] ?? ''}
              autoFocus={index === 0}
              onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))}
            />
          ))}
          <Text size="xs" c="dimmed">
            Tasks already offered stay where they are. A run reads its starter's details as they were when it started,
            unless a step says to read them as they are now.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={setFields.isPending} disabled={Object.keys(changed).length === 0}>
              Save details
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

interface FieldInputProps {
  field: PersonField;
  value: string;
  autoFocus?: boolean;
  onChange: (value: string) => void;
}

/** One field's value, entered the way its kind holds it. */
function FieldInput({ field, value, autoFocus, onChange }: FieldInputProps) {
  const common = { label: field.label, 'data-autofocus': autoFocus || undefined };
  if (field.kind === 'choice') {
    return (
      <Select
        {...common}
        placeholder="Not set"
        data={field.options ?? []}
        value={value || null}
        onChange={(next) => onChange(next ?? '')}
        clearable
        searchable
        comboboxProps={{ withinPortal: true }}
      />
    );
  }
  if (field.kind === 'yes_no') {
    return (
      <Select
        {...common}
        placeholder="Not set"
        data={[
          { value: 'yes', label: 'Yes' },
          { value: 'no', label: 'No' },
        ]}
        value={value || null}
        onChange={(next) => onChange(next ?? '')}
        clearable
        comboboxProps={{ withinPortal: true }}
      />
    );
  }
  if (field.kind === 'person') return <PersonInput {...common} value={value} onChange={onChange} />;
  return <TextInput {...common} placeholder="Not set" value={value} onChange={(event) => onChange(event.currentTarget.value)} />;
}

function PersonInput({
  value,
  onChange,
  ...rest
}: {
  label: string;
  'data-autofocus'?: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  const { data } = useParticipants();
  const people = peopleOptions(data?.participants ?? [], [value]);
  return (
    <Select
      {...rest}
      placeholder="Not set"
      data={people}
      value={value || null}
      onChange={(next) => onChange(next ?? '')}
      clearable
      searchable
      comboboxProps={{ withinPortal: true }}
    />
  );
}
