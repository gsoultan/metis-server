import { Button, Group, Text } from '@mantine/core';

import { useTranslation } from '../../i18n/context';

/** The buttons at the foot of each dialog: cancel, then the one that does it. */
export function Actions({
  onCancel,
  submit,
  disabled,
  loading,
  color,
}: {
  onCancel: () => void;
  submit: string;
  disabled: boolean;
  loading: boolean;
  color?: string;
}) {
  const { t } = useTranslation();
  return (
    <Group justify="flex-end">
      <Button variant="default" onClick={onCancel}>
        {t('platform.cancel')}
      </Button>
      <Button type="submit" color={color} disabled={disabled} loading={loading}>
        {submit}
      </Button>
    </Group>
  );
}

/** Why the server refused, under the fields, as the Add a server dialog shows it. */
export function Refusal({ error }: { error: Error | null }) {
  if (!error) return null;
  return (
    <Text size="sm" c="red">
      {error.message}
    </Text>
  );
}
