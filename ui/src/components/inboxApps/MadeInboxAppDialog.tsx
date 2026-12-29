import { Alert, Button, Code, CopyButton, Group, Modal, Stack, Text } from '@mantine/core';
import { TriangleAlert } from 'lucide-react';
import { actsFor, type MadeInboxApp } from '../../domain/inboxApps';

interface MadeInboxAppDialogProps {
  made: MadeInboxApp | null;
  onClose: () => void;
}

/**
 * An app's new key, the only time it is ever shown: the engine keeps only its
 * hash. Closing is a deliberate "I've copied it", so the key is not lost to a
 * stray click outside the dialog.
 */
export function MadeInboxAppDialog({ made, onClose }: MadeInboxAppDialogProps) {
  return (
    <Modal
      opened={made !== null}
      onClose={onClose}
      title="Copy the app's key"
      size="lg"
      closeOnClickOutside={false}
      closeOnEscape={false}
      withCloseButton={false}
    >
      {made && <MadeKey made={made} onClose={onClose} />}
    </Modal>
  );
}

function MadeKey({ made, onClose }: { made: MadeInboxApp; onClose: () => void }) {
  const expiry = made.app.expires_at ? `expires ${new Date(made.app.expires_at).toLocaleDateString()}` : 'never expires';
  const snippet =
    `app := metis.NewClient("${window.location.origin}",\n    metis.WithInboxAppKey(os.Getenv("METIS_INBOX_APP_KEY")))\n` +
    `tasks, err := app.ActingAs("ana@example.com").Inbox(ctx)`;

  return (
    <Stack gap="md">
      <Text size="sm" c="dimmed">{made.app.name} · {actsFor(made.app)} · {expiry}</Text>
      <Alert color="yellow" icon={<TriangleAlert size={18} />} title="This is the only time you will see it">
        Copy it now and keep it in the app's secret store. If you lose it, make a new key for the app and revoke this one.
      </Alert>
      <Group gap="xs" wrap="nowrap" align="center">
        <Code block style={{ flex: 1, wordBreak: 'break-all', whiteSpace: 'pre-wrap' }}>{made.token}</Code>
        <CopyButton value={made.token}>
          {({ copied, copy }) => (
            <Button variant={copied ? 'light' : 'filled'} color={copied ? 'teal' : undefined} onClick={copy}>
              {copied ? 'Copied' : 'Copy'}
            </Button>
          )}
        </CopyButton>
      </Group>
      <Stack gap={4}>
        <Text size="sm" fw={500}>How the app uses it</Text>
        <Text size="xs" c="dimmed">
          Each call names the person it is for in the <Code>Metis-Act-As</Code> header: their person id, username or
          email. With the Go SDK, put the key in METIS_INBOX_APP_KEY, then:
        </Text>
        <Code block>{snippet}</Code>
      </Stack>
      <Group justify="flex-end">
        <Button onClick={onClose}>I've copied it</Button>
      </Group>
    </Stack>
  );
}
