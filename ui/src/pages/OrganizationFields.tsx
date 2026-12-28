import { Alert, Stack, Text } from '@mantine/core';

import { PageHeader } from '../components/PageHeader';
import { PersonFields } from '../components/PersonFields';
import { hasRole } from '../domain/access';
import { PRIVILEGED_ROLE } from '../domain/roles';
import { useViewerAccess } from '../hooks/useViewerAccess';
import { useTranslation } from '../i18n/context';

/**
 * The facts the organization keeps about its people, which every project
 * shares: one department, one grade, one location for each person, whichever
 * project gives them work. Each project's People page shows the same list.
 *
 * Defining fields is managing People, so it takes the designer role, as on a
 * project's People page.
 */
export function OrganizationFields() {
  const { t } = useTranslation();
  const access = useViewerAccess();
  const isDesigner = hasRole(access, PRIVILEGED_ROLE) || hasRole(access, 'DESIGNER');

  return (
    <Stack gap="xl">
      <PageHeader title={t('page.organizationFields.title')} description={t('page.organizationFields.subtitle')} />
      {isDesigner ? (
        <PersonFields scope="organization" />
      ) : (
        <Alert color="gray" variant="light" radius="md">
          <Text size="sm">Designers and administrators define the fields. Ask one of them to add or change a field.</Text>
        </Alert>
      )}
    </Stack>
  );
}
