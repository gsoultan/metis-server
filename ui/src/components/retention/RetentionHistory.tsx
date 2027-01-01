import { Loader, Modal, Stack, Text, Timeline } from '@mantine/core';

import { periodText, retentionKindLabel, type RetentionSetting } from '../../domain/dataRetention';
import { useRetentionHistory } from '../../hooks/useDataRetention';
import { useTranslation } from '../../i18n/context';

/** Every change to one kind's period, newest first, with who made it, why, and when it applied. */
export function RetentionHistory({ setting, onClose }: { setting: RetentionSetting | null; onClose: () => void }) {
  const { t } = useTranslation();
  const { data, isLoading } = useRetentionHistory(setting?.kind ?? null);

  return (
    <Modal
      opened={setting !== null}
      onClose={onClose}
      title={t('retention.historyOf', { label: setting ? retentionKindLabel(setting.kind, t) : '' })}
    >
      {isLoading ? (
        <Loader size="sm" />
      ) : (
        <Timeline bulletSize={14} lineWidth={2}>
          {(data ?? []).map((c) => (
            <Timeline.Item
              key={c.id}
              title={c.days === null ? t('retention.returnedToInstallation') : periodText(c.days, t)}
            >
              <Stack gap={0}>
                <Text size="xs">{c.reason}</Text>
                <Text size="xs" c="dimmed">
                  {t('retention.changedBy', { name: c.set_by, when: new Date(c.set_at).toLocaleString() })}
                </Text>
                <Text size="xs" c="dimmed">
                  {t('retention.appliesFrom', { when: new Date(c.effective_at).toLocaleString() })}
                </Text>
              </Stack>
            </Timeline.Item>
          ))}
        </Timeline>
      )}
    </Modal>
  );
}
