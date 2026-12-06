import { ActionIcon, Alert, Badge, Button, Group, Menu, Modal, Paper, Stack, Table, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { Crown, MoreHorizontal, Plus, Undo2, UserMinus, Users } from 'lucide-react';
import { useState } from 'react';

import { PageHeader } from '../components/PageHeader';
import { PlatformAdminOnly } from '../components/access/PlatformAdminOnly';
import { AdministratorFields } from '../components/platform/AdministratorFields';
import { Actions, Refusal } from '../components/platform/DialogParts';
import { EmptyState, ErrorState, TableLoadingState } from '../components/state';
import { actsAsOwner, administratorOf, emptyAdministrator, teamInOrder, type AdministratorDraft } from '../domain/platform';
import { platformAdminRefusal } from '../domain/platformAdmin';
import {
  useAcceptOwnership,
  useAddSuperAdmin,
  useCreateSuperAdmin,
  useOfferOwnership,
  usePlatformStanding,
  usePlatformTeam,
  useRemoveFromTeam,
  useWithdrawOwnership,
} from '../hooks/usePlatform';
import { useTranslation } from '../i18n/context';
import { useAppStore } from '../store/useAppStore';

/**
 * Who runs the platform: the owner, and the super administrators the owner
 * added. Only the owner, or an account the operator names, changes it; the
 * owner hands the ownership to a super administrator, who has to accept it.
 */
export function PlatformTeam() {
  const { t, locale } = useTranslation();
  const { data, error, isLoading, refetch } = usePlatformTeam();
  const standing = usePlatformStanding();
  const me = useAppStore((state) => state.user?.id);
  const remove = useRemoveFromTeam();
  const offer = useOfferOwnership();
  const withdraw = useWithdrawOwnership();
  const accept = useAcceptOwnership();
  const [adding, setAdding] = useState(false);
  const refusal = platformAdminRefusal(error?.message);
  const owner = actsAsOwner(standing.data);
  const members = teamInOrder(data ?? []);
  const offerOpen = members.some((m) => !!m.ownership_offered_at);

  const run = async (work: () => Promise<unknown>, success: string) => {
    try {
      await work();
      notifications.show({ color: 'green', message: success });
    } catch (err) {
      notifications.show({
        color: 'red',
        title: t('platform.failed'),
        message: err instanceof Error ? err.message : String(err),
        autoClose: false,
      });
    }
  };

  const header = (
    <PageHeader
      title={t('page.platformTeam.title')}
      description={t('page.platformTeam.subtitle')}
      actions={
        refusal === null &&
        owner && (
          <Button leftSection={<Plus size={16} />} onClick={() => setAdding(true)}>
            {t('platform.team.add')}
          </Button>
        )
      }
    />
  );

  if (refusal !== null) {
    return (
      <Stack gap="xl">
        {header}
        <PlatformAdminOnly refusal={refusal} />
      </Stack>
    );
  }

  return (
    <Stack gap="xl">
      {header}

      {standing.data?.ownership_offered && (
        <Alert color="blue" icon={<Crown size={18} />} title={t('platform.team.offeredTitle')}>
          <Stack gap="sm" align="flex-start">
            <Text size="sm">{t('platform.team.offeredBody')}</Text>
            <Button
              size="xs"
              loading={accept.isPending}
              onClick={() => void run(() => accept.mutateAsync(), t('platform.team.accepted'))}
            >
              {t('platform.team.accept')}
            </Button>
          </Stack>
        </Alert>
      )}

      <Paper p="xl" radius="lg" withBorder shadow="sm">
        {isLoading ? (
          <TableLoadingState rows={3} columns={4} />
        ) : error !== null ? (
          <ErrorState error={error} action={t('platform.team.loadAction')} onRetry={() => void refetch()} />
        ) : members.length === 0 ? (
          <EmptyState icon={Users} title={t('platform.team.none')} description={t('platform.team.noneBody')} />
        ) : (
          <Table verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('platform.team.column.account')}</Table.Th>
                <Table.Th>{t('platform.team.column.role')}</Table.Th>
                <Table.Th>{t('platform.team.column.added')}</Table.Th>
                <Table.Th aria-label={t('platform.column.manage')} />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {members.map((m) => (
                <Table.Tr key={m.account_id}>
                  <Table.Td>
                    <Text fw={600}>{m.display_name || m.username}</Text>
                    <Text size="xs" c="dimmed">
                      {m.email || m.username}
                      {m.account_id === me ? ` · ${t('platform.team.you')}` : ''}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Group gap={6} wrap="nowrap">
                      <Badge variant="light" color={m.role === 'OWNER' ? 'grape' : 'blue'} size="sm">
                        {t(`platform.team.role.${m.role}`)}
                      </Badge>
                      {m.ownership_offered_at && (
                        <Badge variant="outline" size="sm">
                          {t('platform.team.offered')}
                        </Badge>
                      )}
                    </Group>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{new Date(m.added_at).toLocaleDateString(locale)}</Text>
                    {m.granted_by && (
                      <Text size="xs" c="dimmed">
                        {t('platform.team.by', { name: m.granted_by })}
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td>
                    {owner && m.role !== 'OWNER' && (
                      <Menu position="bottom-end" shadow="md" width={260}>
                        <Menu.Target>
                          <ActionIcon variant="subtle" color="gray" aria-label={t('platform.more', { name: m.username })}>
                            <MoreHorizontal size={16} />
                          </ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          {m.ownership_offered_at ? (
                            <Menu.Item
                              leftSection={<Undo2 size={14} />}
                              onClick={() => void run(() => withdraw.mutateAsync(), t('platform.team.withdrawn'))}
                            >
                              {t('platform.team.withdraw')}
                            </Menu.Item>
                          ) : (
                            <Menu.Item
                              leftSection={<Crown size={14} />}
                              disabled={offerOpen}
                              onClick={() =>
                                void run(() => offer.mutateAsync(m.account_id), t('platform.team.offeredTo', { name: m.username }))
                              }
                            >
                              {t('platform.team.offer')}
                            </Menu.Item>
                          )}
                          <Menu.Divider />
                          <Menu.Item
                            color="red"
                            leftSection={<UserMinus size={14} />}
                            onClick={() =>
                              void run(() => remove.mutateAsync(m.account_id), t('platform.team.removed', { name: m.username }))
                            }
                          >
                            {t('platform.team.remove')}
                          </Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    )}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Paper>

      <AddSuperAdminDialog opened={adding} onClose={() => setAdding(false)} />
    </Stack>
  );
}

/** Adds an account that exists, or a new one in no organization, as a super administrator. */
function AddSuperAdminDialog({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const add = useAddSuperAdmin();
  const create = useCreateSuperAdmin();
  const [draft, setDraft] = useState<AdministratorDraft>(emptyAdministrator);
  const who = administratorOf(draft);
  const pending = add.isPending || create.isPending;
  const failure = add.error ?? create.error;

  const close = () => {
    setDraft(emptyAdministrator);
    add.reset();
    create.reset();
    onClose();
  };

  const submit = async () => {
    if (!who) return;
    try {
      if ('account_id' in who) await add.mutateAsync(who.account_id);
      else await create.mutateAsync(who);
      notifications.show({ color: 'green', message: t('platform.team.added') });
      close();
    } catch {
      // Shown under the fields.
    }
  };

  return (
    <Modal opened={opened} onClose={close} title={t('platform.team.addTitle')} centered size="lg">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Stack>
          <Text size="sm" c="dimmed">
            {t('platform.team.addBody')}
          </Text>
          <AdministratorFields value={draft} onChange={setDraft} disabled={pending} />
          <Refusal error={failure} />
          <Actions onCancel={close} submit={t('platform.team.addSubmit')} disabled={who === null} loading={pending} />
        </Stack>
      </form>
    </Modal>
  );
}
