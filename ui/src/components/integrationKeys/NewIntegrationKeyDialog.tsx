import { Alert, Button, Checkbox, Group, Modal, SegmentedControl, Stack, Text, TextInput } from '@mantine/core';
import { AlertCircle } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  DEFAULT_KEY_LIFETIME,
  KEY_LIFETIMES,
  KEY_ROLE_OPTIONS,
  KEY_USER_ROLE,
  keyExpiry,
  type KeyLifetime,
  type MadeIntegrationKey,
} from '../../domain/integrationKeys';
import { useCreateIntegrationKey } from '../../hooks/useIntegrationKeys';
import { errorMessage } from '../../services/shared/errors';

/** The longest name the server takes for a key. */
const MAX_NAME = 100;

interface NewIntegrationKeyDialogProps {
  organizationName: string;
  opened: boolean;
  onClose: () => void;
  onMade: (key: MadeIntegrationKey) => void;
}

/**
 * Makes a key for one of the organization's programs: what it is called, what
 * it may do, and how long it lasts. Mounted only while open, so each opening
 * starts from a blank form.
 */
export function NewIntegrationKeyDialog({ organizationName, opened, onClose, onMade }: NewIntegrationKeyDialogProps) {
  return (
    <Modal opened={opened} onClose={onClose} title="New API key" size="lg">
      {opened && <NewKeyForm organizationName={organizationName} onClose={onClose} onMade={onMade} />}
    </Modal>
  );
}

function NewKeyForm({ organizationName, onClose, onMade }: Omit<NewIntegrationKeyDialogProps, 'opened'>) {
  const create = useCreateIntegrationKey();
  const [name, setName] = useState('');
  const [roles, setRoles] = useState<string[]>([KEY_USER_ROLE]);
  const [lifetime, setLifetime] = useState<KeyLifetime>(DEFAULT_KEY_LIFETIME);

  const expiry = keyExpiry(lifetime, new Date());
  const trimmed = name.trim();
  const ready = trimmed !== '' && roles.length > 0 && !create.isPending;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    create.mutate(
      { name: trimmed, roles, expires_at: expiry?.toISOString() },
      { onSuccess: (made) => onMade(made) },
    );
  };

  return (
    <form onSubmit={submit}>
      <Stack gap="md">
        <Text size="sm" c="dimmed">For one of your programs, in {organizationName}.</Text>
        <TextInput
          label="Name"
          required
          data-autofocus
          maxLength={MAX_NAME}
          placeholder="ERP order sync"
          description="Say which program uses it, so you know which key to revoke."
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
        />
        <Checkbox.Group
          label="What it can do"
          description="Administrator is not offered: a key can never manage members, settings or other keys."
          value={roles}
          onChange={setRoles}
          error={roles.length === 0 ? 'Choose at least one role.' : undefined}
        >
          <Stack gap="xs" mt="xs">
            {KEY_ROLE_OPTIONS.map((option) => (
              <Checkbox key={option.value} value={option.value} label={option.label} description={option.description} />
            ))}
          </Stack>
        </Checkbox.Group>
        <Stack gap={4}>
          <Text size="sm" fw={500} id="key-lifetime-label">Expires</Text>
          <SegmentedControl
            aria-labelledby="key-lifetime-label"
            data={KEY_LIFETIMES.map((option) => ({ value: option.value, label: option.label }))}
            value={lifetime}
            onChange={(value) => setLifetime(value as KeyLifetime)}
          />
          <Text size="xs" c="dimmed">
            {expiry
              ? `On ${expiry.toLocaleDateString()}. You can revoke it before then.`
              : 'It works until you revoke it. A key that never expires is worth revoking and replacing now and then.'}
          </Text>
        </Stack>
        {create.isError && (
          <Alert color="red" icon={<AlertCircle size={18} />}>
            {errorMessage(create.error, 'The key could not be made.')}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={!ready} loading={create.isPending}>Make key</Button>
        </Group>
      </Stack>
    </form>
  );
}
