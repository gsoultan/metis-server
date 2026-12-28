import { Alert, Button, Checkbox, Group, Modal, MultiSelect, Radio, SegmentedControl, Stack, Text, TextInput } from '@mantine/core';
import { AlertCircle } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { DEFAULT_KEY_LIFETIME, KEY_LIFETIMES, keyExpiry, type KeyLifetime } from '../../domain/integrationKeys';
import { draftReady, MAX_APP_NAME, MAX_APP_UNITS, type InboxAppDraft, type MadeInboxApp } from '../../domain/inboxApps';
import { useCreateInboxApp } from '../../hooks/useInboxApps';
import { useOrganizationGroups } from '../../hooks/useOrganizationPeople';
import { errorMessage } from '../../services/shared/errors';

interface NewInboxAppDialogProps {
  organizationName: string;
  opened: boolean;
  onClose: () => void;
  onMade: (made: MadeInboxApp) => void;
}

/**
 * Makes a key for one third-party app: what it is called, whose inbox it may
 * work, what it may do there, and how long it lasts. Mounted only while open,
 * so each opening starts from a blank form.
 */
export function NewInboxAppDialog({ organizationName, opened, onClose, onMade }: NewInboxAppDialogProps) {
  return (
    <Modal opened={opened} onClose={onClose} title="New inbox app" size="lg">
      {opened && <NewAppForm organizationName={organizationName} onClose={onClose} onMade={onMade} />}
    </Modal>
  );
}

function NewAppForm({ organizationName, onClose, onMade }: Omit<NewInboxAppDialogProps, 'opened'>) {
  const create = useCreateInboxApp();
  const groups = useOrganizationGroups();
  const [name, setName] = useState('');
  const [who, setWho] = useState<'units' | 'everyone'>('units');
  const [units, setUnits] = useState<string[]>([]);
  const [inside, setInside] = useState(true);
  const [canClaim, setCanClaim] = useState(true);
  const [canComplete, setCanComplete] = useState(true);
  const [lifetime, setLifetime] = useState<KeyLifetime>(DEFAULT_KEY_LIFETIME);
  const unitNames = useMemo(
    () => [...new Set((groups.data ?? []).map((group) => group.name))].sort((a, b) => a.localeCompare(b)),
    [groups.data],
  );

  const expiry = keyExpiry(lifetime, new Date());
  const draft: InboxAppDraft = {
    name: name.trim(),
    all_people: who === 'everyone',
    units: who === 'everyone' ? [] : units,
    include_inside: who === 'units' && inside,
    can_claim: canClaim,
    can_complete: canComplete,
    expires_at: expiry?.toISOString(),
  };
  const ready = draftReady(draft) && !create.isPending;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    create.mutate(draft, { onSuccess: (made) => onMade(made) });
  };

  return (
    <form onSubmit={submit}>
      <Stack gap="md">
        <Text size="sm" c="dimmed">For an app that shows people of {organizationName} their tasks.</Text>
        <TextInput
          label="Name"
          required
          data-autofocus
          maxLength={MAX_APP_NAME}
          placeholder="HR portal"
          description="Say which app uses it. People's task history names it beside them."
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
        />
        <Radio.Group label="Whose inbox it may work" value={who} onChange={(value) => setWho(value as 'units' | 'everyone')}>
          <Stack gap="xs" mt="xs">
            <Radio value="units" label="People in chosen units" description="Anybody else it names is refused." />
            <Radio value="everyone" label="Everyone in the organization" />
          </Stack>
        </Radio.Group>
        {who === 'units' && (
          <Stack gap="xs">
            <MultiSelect
              label="Units"
              placeholder={units.length === 0 ? 'Pick units' : undefined}
              data={unitNames}
              value={units}
              onChange={setUnits}
              searchable
              maxValues={MAX_APP_UNITS}
              error={units.length === 0 ? 'Choose at least one unit.' : undefined}
              nothingFoundMessage={groups.isLoading ? 'Loading units…' : 'No unit of that name'}
            />
            <Checkbox
              label="And the units inside them"
              checked={inside}
              onChange={(event) => setInside(event.currentTarget.checked)}
            />
          </Stack>
        )}
        <Stack gap="xs">
          <Text size="sm" fw={500}>What it can do</Text>
          <Text size="xs" c="dimmed">
            It always sees the person's tasks. It never does more than the person may, and never reaches anything but
            their inbox.
          </Text>
          <Checkbox label="Claim and release tasks" checked={canClaim} onChange={(event) => setCanClaim(event.currentTarget.checked)} />
          <Checkbox label="Complete tasks" checked={canComplete} onChange={(event) => setCanComplete(event.currentTarget.checked)} />
        </Stack>
        <Stack gap={4}>
          <Text size="sm" fw={500} id="app-lifetime-label">Expires</Text>
          <SegmentedControl
            aria-labelledby="app-lifetime-label"
            data={KEY_LIFETIMES.map((option) => ({ value: option.value, label: option.label }))}
            value={lifetime}
            onChange={(value) => setLifetime(value as KeyLifetime)}
          />
          <Text size="xs" c="dimmed">
            {expiry
              ? `On ${expiry.toLocaleDateString()}. Make a second key before then and move the app to it.`
              : 'It works until you revoke it. A key that never expires is worth replacing now and then.'}
          </Text>
        </Stack>
        {create.isError && (
          <Alert color="red" icon={<AlertCircle size={18} />}>
            {errorMessage(create.error, 'The app could not be made.')}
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
