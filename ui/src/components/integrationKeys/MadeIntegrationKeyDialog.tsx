import { Alert, Button, Code, CopyButton, Group, Modal, Stack, Text } from '@mantine/core';
import { TriangleAlert } from 'lucide-react';
import { keyRoleLabel, type MadeIntegrationKey } from '../../domain/integrationKeys';

interface MadeIntegrationKeyDialogProps {
  made: MadeIntegrationKey | null;
  onClose: () => void;
}

/**
 * The new key, the only time it is ever shown: metis-server keeps only its
 * hash. Closing is a deliberate "I've copied it", so the key is not lost to a
 * stray click outside the dialog.
 */
export function MadeIntegrationKeyDialog({ made, onClose }: MadeIntegrationKeyDialogProps) {
  return (
    <Modal
      opened={made !== null}
      onClose={onClose}
      title="Copy your new API key"
      size="lg"
      closeOnClickOutside={false}
      closeOnEscape={false}
      withCloseButton={false}
    >
      {made && <MadeKey made={made} onClose={onClose} />}
    </Modal>
  );
}

function MadeKey({ made, onClose }: { made: MadeIntegrationKey; onClose: () => void }) {
  const roles = made.roles.map(keyRoleLabel).join(', ');
  const expiry = made.expires_at ? `expires ${new Date(made.expires_at).toLocaleDateString()}` : 'never expires';
  const snippet = `client := metis.NewClient("${window.location.origin}",\n    metis.WithToken(os.Getenv("METIS_TOKEN")))`;

  return (
    <Stack gap="md">
      <Text size="sm" c="dimmed">{made.name} · {roles} · {expiry}</Text>
      <Alert color="yellow" icon={<TriangleAlert size={18} />} title="This is the only time you will see it">
        Copy it now and keep it in your program's secret store. If you lose it, revoke it and make another.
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
        <Text size="sm" fw={500}>Use it from Go</Text>
        <Text size="xs" c="dimmed">Put the key in METIS_TOKEN, then:</Text>
        <Code block>{snippet}</Code>
      </Stack>
      <Group justify="flex-end">
        <Button onClick={onClose}>I've copied it</Button>
      </Group>
    </Stack>
  );
}
