import { Badge, Button, Group, NumberInput, Stack, Text, TextInput } from '@mantine/core';
import { History, Pencil } from 'lucide-react';
import { useState } from 'react';

import {
  daysInForce,
  periodText,
  retentionDraftProblem,
  retentionKindHelp,
  retentionKindLabel,
  retentionSource,
  type RetentionSetting,
} from '../../domain/dataRetention';
import { useSetRetentionPeriod } from '../../hooks/useDataRetention';
import { useTranslation } from '../../i18n/context';

const SOURCE_COLOR = { organization: 'blue', installation: 'teal' } as const;

interface Props {
  setting: RetentionSetting;
  onShowHistory: (setting: RetentionSetting) => void;
}

/**
 * One kind of data: how long the organization keeps it, where that period
 * comes from, a change waiting for its time, and a way to change it with a
 * reason.
 *
 * A shorter period waits a week before it applies, so a mistake can be put
 * right before anything is deleted; the engine decides that, and the row says
 * when.
 */
export function RetentionRow({ setting, onShowHistory }: Props) {
  const { t } = useTranslation();
  const change = useSetRetentionPeriod(t('retention.failed'));
  const [editing, setEditing] = useState(false);
  const [days, setDays] = useState<number | string>('');
  const [reason, setReason] = useState('');
  const label = retentionKindLabel(setting.kind, t);
  const source = retentionSource(setting);
  const problem = retentionDraftProblem(setting, days, reason);
  const latest = setting.waiting ?? setting.in_force;

  const open = () => {
    setDays(daysInForce(setting));
    setReason('');
    setEditing(true);
  };
  const send = (next: number | null) =>
    change.mutate({ kind: setting.kind, days: next, reason }, { onSuccess: () => setEditing(false) });

  return (
    <Stack gap={6} py="sm">
      <Group justify="space-between" wrap="nowrap" align="flex-start">
        <Stack gap={2}>
          <Group gap="xs">
            <Text fw={600} size="sm">{label}</Text>
            <Badge size="xs" variant="light" color={SOURCE_COLOR[source]}>
              {t(`retention.source.${source}`)}
            </Badge>
            {setting.waiting && (
              <Badge size="xs" variant="light" color="orange">{t('retention.waitingBadge')}</Badge>
            )}
          </Group>
          <Text size="xs" c="dimmed">{retentionKindHelp(setting.kind, t)}</Text>
          <Text size="sm">{periodText(daysInForce(setting), t)}</Text>
          {setting.waiting && (
            <Text size="xs" c="orange.8">
              {t('retention.waitingFrom', {
                period: setting.waiting.days === null
                  ? t('retention.installationPeriod', { period: periodText(setting.installation_days, t) })
                  : periodText(setting.waiting.days, t),
                when: new Date(setting.waiting.effective_at).toLocaleString(),
              })}
            </Text>
          )}
          {latest && (
            <Text size="xs" c="dimmed">
              {t('retention.changedBy', { name: latest.set_by, when: new Date(latest.set_at).toLocaleString() })}
            </Text>
          )}
        </Stack>
        <Group gap="xs" wrap="nowrap">
          {latest && (
            <Button size="xs" variant="subtle" leftSection={<History size={14} />} onClick={() => onShowHistory(setting)}>
              {t('retention.history')}
            </Button>
          )}
          {!editing && (
            <Button size="xs" variant="light" leftSection={<Pencil size={14} />} onClick={open}
              aria-label={t('retention.changeNamed', { label })}>
              {t('retention.change')}
            </Button>
          )}
        </Group>
      </Group>

      {editing && (
        <Stack gap="xs" pl="md">
          <NumberInput
            label={t('retention.daysLabel', { label })}
            description={t('retention.daysHelp', {
              floor: setting.floor_days,
              installation: periodText(setting.installation_days, t),
            })}
            value={days}
            onChange={setDays}
            min={0}
            allowDecimal={false}
            allowNegative={false}
            error={problem === 'floor' ? t('retention.belowFloor', { floor: setting.floor_days }) : undefined}
          />
          <TextInput
            label={t('retention.reason')}
            placeholder={t('retention.reasonPlaceholder')}
            value={reason}
            onChange={(e) => setReason(e.currentTarget.value)}
            required
          />
          <Text size="xs" c="dimmed">{t('retention.appliesAfterAWeek')}</Text>
          <Group gap="xs">
            <Button size="xs" onClick={() => send(Number(days))} disabled={problem !== null} loading={change.isPending}>
              {t('retention.save')}
            </Button>
            {source === 'organization' && (
              <Button size="xs" variant="default" onClick={() => send(null)} disabled={reason.trim() === ''} loading={change.isPending}>
                {t('retention.useInstallation')}
              </Button>
            )}
            <Button size="xs" variant="subtle" onClick={() => setEditing(false)}>{t('retention.cancel')}</Button>
          </Group>
        </Stack>
      )}
    </Stack>
  );
}
