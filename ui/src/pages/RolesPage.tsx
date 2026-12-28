import { Stack } from '@mantine/core';

import { PageHeader } from '../components/PageHeader';
import { RolesPanel } from '../components/units/RolesPanel';
import { hasRole } from '../domain/access';
import { PRIVILEGED_ROLE } from '../domain/roles';
import { useViewerAccess } from '../hooks/useViewerAccess';
import { useTranslation } from '../i18n/context';

/** What people can be given work as across units, such as Approver or Buyer. */
export function RolesPage() {
  const { t } = useTranslation();
  const access = useViewerAccess();
  const canChange = hasRole(access, PRIVILEGED_ROLE) || hasRole(access, 'DESIGNER');
  return (
    <Stack gap="xl">
      <PageHeader title={t('page.workRoles.title')} description={t('page.workRoles.subtitle')} />
      <RolesPanel canChange={canChange} />
    </Stack>
  );
}
