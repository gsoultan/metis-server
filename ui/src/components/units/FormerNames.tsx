import { Badge, Button, CloseButton, Group, Modal, Stack, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';

import type { FormerNameOwner } from '../../domain/organizationPeople';
import { useForgetFormerName } from '../../hooks/useFormerNames';

interface FormerNamesProps {
  owner: FormerNameOwner;
  /** What the unit or person is called now, for the words around the names. */
  current: string;
  names: readonly string[];
  canChange: boolean;
}

/**
 * The names a unit or a person had before they were renamed.
 *
 * Steps written against an old name still reach them, so the names are shown
 * where the unit or person is, and can be let go one at a time once no step
 * needs them.
 */
export function FormerNames({ owner, current, names, canChange }: FormerNamesProps) {
  const forget = useForgetFormerName();
  const [asked, setAsked] = useState<string | null>(null);
  if (names.length === 0) return null;
  const them = owner.kind === 'unit' ? 'this unit' : current;

  return (
    <Stack gap={4}>
      <Text size="sm" fw={600}>Former names</Text>
      <Text size="xs" c="dimmed">{`Steps that still use one of these names reach ${them}.`}</Text>
      <Group gap={6}>
        {names.map((name) => (
          <Badge
            key={name}
            variant="light"
            color="gray"
            tt="none"
            rightSection={
              canChange ? (
                <CloseButton size="xs" aria-label={`Forget the former name ${name}`} onClick={() => setAsked(name)} />
              ) : undefined
            }
          >
            {name}
          </Badge>
        ))}
      </Group>

      <Modal opened={asked !== null} onClose={() => setAsked(null)} radius="md" title={<Text fw={700}>{`Forget “${asked ?? ''}”`}</Text>}>
        <Stack gap="md">
          <Text size="sm">
            {`Steps that still use “${asked ?? ''}” will reach nobody, and the name can be given to someone else. ${current} keeps its other names.`}
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setAsked(null)}>Keep it</Button>
            <Button
              color="red"
              loading={forget.isPending}
              onClick={() => {
                if (!asked) return;
                forget.mutate(
                  { owner, name: asked },
                  {
                    onSuccess: () => {
                      notifications.show({ title: 'Forgotten', message: `“${asked}” no longer reaches ${current}.`, color: 'teal' });
                      setAsked(null);
                    },
                  },
                );
              }}
            >
              Forget it
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
