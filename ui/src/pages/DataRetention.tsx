import { Card, Divider, Skeleton } from '@mantine/core';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';

import { PageHeader, PageShell } from '../components/layout';
import { RetentionHistory } from '../components/retention/RetentionHistory';
import { RetentionRow } from '../components/retention/RetentionRow';
import { EmptyState, ErrorState } from '../components/state';
import { hasRole } from '../domain/access';
import { orderSettings, type RetentionSetting } from '../domain/dataRetention';
import { PRIVILEGED_ROLE } from '../domain/roles';
import { useRetentionSettings } from '../hooks/useDataRetention';
import { useViewerAccess } from '../hooks/useViewerAccess';
import { useTranslation } from '../i18n/context';

/**
 * How long this organization keeps each kind of its data.
 *
 * Every kind follows the installation's period until an administrator sets
 * the organization's own, with a reason. The engine keeps a floor under each
 * kind and makes a shorter period wait a week, so the page says both rather
 * than letting somebody find out from a refusal.
 */
export function DataRetention() {
  const { t } = useTranslation();
  const viewer = useViewerAccess();
  const isAdministrator = hasRole(viewer, PRIVILEGED_ROLE);

  return (
    <PageShell>
      <PageHeader title={t('page.retention.title')} description={t('page.retention.subtitle')} />
      {isAdministrator ? (
        <RetentionSettings />
      ) : (
        <EmptyState
          icon={ShieldCheck}
          title={t('retention.adminOnly.title')}
          description={t('retention.adminOnly.description')}
        />
      )}
    </PageShell>
  );
}

function RetentionSettings() {
  const { data, isLoading, error, refetch } = useRetentionSettings(true);
  const [history, setHistory] = useState<RetentionSetting | null>(null);

  if (isLoading) {
    return <Skeleton h={320} radius="lg" />;
  }
  if (error) {
    return <ErrorState error={error} action="load the retention periods" onRetry={() => void refetch()} />;
  }
  return (
    <Card withBorder radius="lg" px="xl" py="sm">
      {orderSettings(data ?? []).map((setting, i) => (
        <div key={setting.kind}>
          {i > 0 && <Divider />}
          <RetentionRow setting={setting} onShowHistory={setHistory} />
        </div>
      ))}
      <RetentionHistory setting={history} onClose={() => setHistory(null)} />
    </Card>
  );
}
