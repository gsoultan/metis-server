import { Alert, Modal, NumberInput, Select, Stack, Text, TextInput, Textarea } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';

import {
  ASSIGNMENT_DEFAULT_DAYS,
  ASSIGNMENT_MAX_DAYS,
  ASSIGNMENT_ROLES,
  administratorOf,
  deleteConfirmed,
  emptyAdministrator,
  type AdministratorDraft,
  type PlatformOrganization,
} from '../../domain/platform';
import {
  useAddOrganizationAdministrator,
  useAssignMyself,
  useCreatePlatformOrganization,
  useDeletePlatformOrganization,
  useSuspendOrganization,
} from '../../hooks/usePlatform';
import { useTranslation } from '../../i18n/context';
import { AdministratorFields } from './AdministratorFields';
import { Actions, Refusal } from './DialogParts';

const done = (message: string) => notifications.show({ color: 'green', message });

/** A new organization with its first administrator. The team member who makes it does not join it. */
export function NewOrganizationDialog({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const create = useCreatePlatformOrganization();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [admin, setAdmin] = useState<AdministratorDraft>(emptyAdministrator);
  const administrator = administratorOf(admin);

  const close = () => {
    setName('');
    setDescription('');
    setAdmin(emptyAdministrator);
    create.reset();
    onClose();
  };

  const submit = () => {
    if (!administrator || !name.trim()) return;
    create.mutate(
      { name: name.trim(), description: description.trim() || undefined, administrator },
      {
        onSuccess: () => {
          done(t('platform.create.done', { name: name.trim() }));
          close();
        },
      },
    );
  };

  return (
    <Modal opened={opened} onClose={close} title={t('platform.create.title')} centered size="lg">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Stack>
          <Text size="sm" c="dimmed">
            {t('platform.create.body')}
          </Text>
          <TextInput label={t('platform.create.name')} value={name} onChange={(e) => setName(e.currentTarget.value)} required />
          <Textarea
            label={t('platform.create.description')}
            value={description}
            onChange={(e) => setDescription(e.currentTarget.value)}
            autosize
            minRows={2}
          />
          <AdministratorFields value={admin} onChange={setAdmin} disabled={create.isPending} />
          <Refusal error={create.error} />
          <Actions
            onCancel={close}
            submit={t('platform.create.submit')}
            disabled={!name.trim() || administrator === null}
            loading={create.isPending}
          />
        </Stack>
      </form>
    </Modal>
  );
}

/** Makes an account an administrator of the organization; its administrators are told. */
export function AddAdministratorDialog({ organization, onClose }: { organization: PlatformOrganization | null; onClose: () => void }) {
  const { t } = useTranslation();
  const add = useAddOrganizationAdministrator();
  const [admin, setAdmin] = useState<AdministratorDraft>(emptyAdministrator);
  const administrator = administratorOf(admin);

  const close = () => {
    setAdmin(emptyAdministrator);
    add.reset();
    onClose();
  };

  return (
    <Modal
      opened={organization !== null}
      onClose={close}
      title={t('platform.addAdmin.title', { name: organization?.name ?? '' })}
      centered
      size="lg"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!organization || !administrator) return;
          add.mutate(
            { id: organization.id, administrator },
            {
              onSuccess: () => {
                done(t('platform.addAdmin.done', { name: organization.name }));
                close();
              },
            },
          );
        }}
      >
        <Stack>
          <Text size="sm" c="dimmed">
            {t('platform.addAdmin.body')}
          </Text>
          <AdministratorFields value={admin} onChange={setAdmin} disabled={add.isPending} />
          <Refusal error={add.error} />
          <Actions onCancel={close} submit={t('platform.addAdmin.submit')} disabled={administrator === null} loading={add.isPending} />
        </Stack>
      </form>
    </Modal>
  );
}

/** Lets the signed-in member into the organization: a role, a reason and an end. */
export function AssignMyselfDialog({ organization, onClose }: { organization: PlatformOrganization | null; onClose: () => void }) {
  const { t } = useTranslation();
  const assign = useAssignMyself();
  const [role, setRole] = useState<string>('VIEWER');
  const [reason, setReason] = useState('');
  const [days, setDays] = useState<number>(ASSIGNMENT_DEFAULT_DAYS);

  const close = () => {
    setRole('VIEWER');
    setReason('');
    setDays(ASSIGNMENT_DEFAULT_DAYS);
    assign.reset();
    onClose();
  };

  return (
    <Modal
      opened={organization !== null}
      onClose={close}
      title={t('platform.assign.title', { name: organization?.name ?? '' })}
      centered
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!organization || !reason.trim()) return;
          assign.mutate(
            { id: organization.id, role, reason: reason.trim(), days },
            {
              onSuccess: () => {
                done(t('platform.assign.done', { name: organization.name, days }));
                close();
              },
            },
          );
        }}
      >
        <Stack>
          <Text size="sm" c="dimmed">
            {t('platform.assign.body')}
          </Text>
          <Select
            label={t('platform.assign.role')}
            value={role}
            onChange={(v) => setRole(v ?? 'VIEWER')}
            data={ASSIGNMENT_ROLES.map((r) => ({ value: r, label: t(`platform.role.${r}`) }))}
            allowDeselect={false}
          />
          <Textarea
            label={t('platform.assign.reason')}
            description={t('platform.assign.reasonHint')}
            value={reason}
            onChange={(e) => setReason(e.currentTarget.value)}
            autosize
            minRows={2}
            required
          />
          <NumberInput
            label={t('platform.assign.days')}
            value={days}
            onChange={(v) => setDays(typeof v === 'number' ? v : ASSIGNMENT_DEFAULT_DAYS)}
            min={1}
            max={ASSIGNMENT_MAX_DAYS}
            clampBehavior="strict"
            allowDecimal={false}
          />
          <Refusal error={assign.error} />
          <Actions onCancel={close} submit={t('platform.assign.submit')} disabled={!reason.trim()} loading={assign.isPending} />
        </Stack>
      </form>
    </Modal>
  );
}

/** Suspends the organization: nobody in it signs in and its runs wait, until it is reactivated. */
export function SuspendDialog({ organization, onClose }: { organization: PlatformOrganization | null; onClose: () => void }) {
  const { t } = useTranslation();
  const suspend = useSuspendOrganization();
  const [reason, setReason] = useState('');

  const close = () => {
    setReason('');
    suspend.reset();
    onClose();
  };

  return (
    <Modal
      opened={organization !== null}
      onClose={close}
      title={t('platform.suspend.title', { name: organization?.name ?? '' })}
      centered
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!organization || !reason.trim()) return;
          suspend.mutate(
            { id: organization.id, reason: reason.trim() },
            {
              onSuccess: () => {
                done(t('platform.suspend.done', { name: organization.name }));
                close();
              },
            },
          );
        }}
      >
        <Stack>
          <Text size="sm">{t('platform.suspend.body')}</Text>
          <Textarea
            label={t('platform.suspend.reason')}
            value={reason}
            onChange={(e) => setReason(e.currentTarget.value)}
            autosize
            minRows={2}
            required
          />
          <Refusal error={suspend.error} />
          <Actions
            onCancel={close}
            submit={t('platform.suspend.submit')}
            color="orange"
            disabled={!reason.trim()}
            loading={suspend.isPending}
          />
        </Stack>
      </form>
    </Modal>
  );
}

/** Deletes a suspended organization once its name is typed exactly as it is. */
export function DeleteOrganizationDialog({
  organization,
  onClose,
  onDeleted,
}: {
  organization: PlatformOrganization | null;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const { t } = useTranslation();
  const remove = useDeletePlatformOrganization();
  const [typed, setTyped] = useState('');

  const close = () => {
    setTyped('');
    remove.reset();
    onClose();
  };

  return (
    <Modal
      opened={organization !== null}
      onClose={close}
      title={t('platform.delete.title', { name: organization?.name ?? '' })}
      centered
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!organization || !deleteConfirmed(organization, typed)) return;
          remove.mutate(
            { id: organization.id, confirmName: typed },
            {
              onSuccess: () => {
                done(t('platform.delete.done', { name: organization.name }));
                close();
                onDeleted?.();
              },
            },
          );
        }}
      >
        <Stack>
          {organization && !organization.suspended_at ? (
            <Alert color="orange" icon={<TriangleAlert size={18} />}>
              {t('platform.delete.suspendFirst')}
            </Alert>
          ) : (
            <>
              <Text size="sm">{t('platform.delete.body')}</Text>
              <TextInput
                label={t('platform.delete.type', { name: organization?.name ?? '' })}
                value={typed}
                onChange={(e) => setTyped(e.currentTarget.value)}
                autoComplete="off"
                data-autofocus
              />
            </>
          )}
          <Refusal error={remove.error} />
          <Actions
            onCancel={close}
            submit={t('platform.delete.submit')}
            color="red"
            disabled={!organization || !deleteConfirmed(organization, typed)}
            loading={remove.isPending}
          />
        </Stack>
      </form>
    </Modal>
  );
}
