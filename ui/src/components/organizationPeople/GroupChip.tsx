import { Badge, Text } from '@mantine/core';

import { kindColour, type OrganizationGroup } from '../../domain/organizationPeople';

/** A group a person is in: its kind as a small tag, its name, and whether they head it. */
export function GroupChip({ group, head }: { group: OrganizationGroup; head: boolean }) {
  return (
    <Badge
      size="lg"
      radius="sm"
      variant="default"
      tt="none"
      fw={500}
      leftSection={
        group.kind ? (
          <Text span size="10px" fw={700} tt="uppercase" c={`${kindColour(group.kind)}.7`}>
            {group.kind}
          </Text>
        ) : undefined
      }
      rightSection={
        head ? (
          <Text span size="xs" fw={600} c="orange.7">
            Head
          </Text>
        ) : undefined
      }
    >
      {group.name}
    </Badge>
  );
}
