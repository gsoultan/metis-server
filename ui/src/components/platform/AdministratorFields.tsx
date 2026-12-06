import { PasswordInput, SegmentedControl, Stack, Text, TextInput } from '@mantine/core';

import type { AdministratorDraft } from '../../domain/platform';
import { useTranslation } from '../../i18n/context';

/**
 * Who becomes an organization's administrator: a new account, made in it, or
 * an account that exists, named by its id.
 */
export function AdministratorFields({
  value,
  onChange,
  disabled,
}: {
  value: AdministratorDraft;
  onChange: (next: AdministratorDraft) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const set = (patch: Partial<AdministratorDraft>) => onChange({ ...value, ...patch });
  return (
    <Stack gap="sm">
      <Stack gap={6}>
        <Text size="sm" fw={500} id="administrator-kind">
          {t('platform.admin.who')}
        </Text>
        <SegmentedControl
          aria-labelledby="administrator-kind"
          value={value.kind}
          onChange={(kind) => set({ kind: kind as AdministratorDraft['kind'] })}
          disabled={disabled}
          data={[
            { value: 'new', label: t('platform.admin.new') },
            { value: 'existing', label: t('platform.admin.existing') },
          ]}
        />
      </Stack>
      {value.kind === 'existing' ? (
        <TextInput
          label={t('platform.admin.accountId')}
          description={t('platform.admin.accountIdHint')}
          value={value.accountId}
          onChange={(e) => set({ accountId: e.currentTarget.value })}
          disabled={disabled}
          required
        />
      ) : (
        <>
          <TextInput
            label={t('platform.admin.username')}
            value={value.username}
            onChange={(e) => set({ username: e.currentTarget.value })}
            disabled={disabled}
            required
          />
          <TextInput
            label={t('platform.admin.displayName')}
            value={value.displayName}
            onChange={(e) => set({ displayName: e.currentTarget.value })}
            disabled={disabled}
          />
          <TextInput
            label={t('platform.admin.email')}
            type="email"
            value={value.email}
            onChange={(e) => set({ email: e.currentTarget.value })}
            disabled={disabled}
          />
          <PasswordInput
            label={t('platform.admin.password')}
            description={t('platform.admin.passwordHint')}
            value={value.password}
            onChange={(e) => set({ password: e.currentTarget.value })}
            disabled={disabled}
            required
          />
        </>
      )}
    </Stack>
  );
}
