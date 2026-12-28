import { Stack } from '@mantine/core';

import { PageHeader } from '../components/PageHeader';
import { UnitsPanel } from '../components/units/UnitsPanel';
import { hasRole } from '../domain/access';
import { PRIVILEGED_ROLE } from '../domain/roles';
import { useViewerAccess } from '../hooks/useViewerAccess';
import { useTranslation } from '../i18n/context';

/**
 * The organization's units, as a list or a chart. Every project of the
 * organization names the same units, so they have one page, not one per project.
 */
export function UnitsPage() {
  const { t } = useTranslation();
  const access = useViewerAccess();
  const canChange = hasRole(access, PRIVILEGED_ROLE) || hasRole(access, 'DESIGNER');
  return (
    <Stack gap="xl">
      <PageHeader title={t('page.units.title')} description={t('page.units.subtitle')} />
      <UnitsPanel canChange={canChange} />
    </Stack>
  );
}
