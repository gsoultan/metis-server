import { Stack, Text } from '@mantine/core';

/** One count with its label, as the Global pages show their totals. */
export function Figure({ label, value }: { label: string; value: number | string }) {
  return (
    <Stack gap={2}>
      <Text size="xl" fw={700}>
        {value}
      </Text>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
    </Stack>
  );
}
