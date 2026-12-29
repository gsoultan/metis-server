import { Autocomplete, Button, Group, Modal, Select, Stack, Text, TextInput, Textarea } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';

import { MAX_UNIT_NAME_LENGTH, parentChoices, UNIT_KINDS, unitPath, type Unit } from '../../domain/units';
import { useChangeUnit, useCreateUnit } from '../../hooks/useUnits';
import { UnitSharingSection } from '../organizationPeople/UnitSharingSection';
import { FormerNames } from './FormerNames';

/** The most characters a unit's type keeps, as the engine allows. */
const MAX_KIND_LENGTH = 40;

interface UnitDialogProps {
  /** The unit being moved, or null for a new one. */
  unit: Unit | null;
  units: readonly Unit[];
  onClose: () => void;
}

/**
 * Makes a unit, or renames, moves or retypes one.
 *
 * A unit cannot be put inside itself or inside a unit within it: those are
 * not offered, and the engine refuses them too. A unit's name is what process
 * steps name it by, so a rename keeps the old name as a former name that
 * still reaches the unit.
 */
export function UnitDialog({ unit, units, onClose }: UnitDialogProps) {
  const [name, setName] = useState(unit?.name ?? '');
  const [parent, setParent] = useState<string | null>(unit?.parent_id ?? null);
  const [kind, setKind] = useState(unit?.kind ?? '');
  const [description, setDescription] = useState('');
  const create = useCreateUnit();
  const change = useChangeUnit();
  const saving = create.isPending || change.isPending;
  const ready = name.trim() !== '';

  const save = () => {
    const done = (message: string) => {
      notifications.show({ title: 'Unit saved', message, color: 'teal' });
      onClose();
    };
    if (unit) {
      const moved = (parent ?? '') !== (unit.parent_id ?? '');
      const renamed = name.trim() !== unit.name;
      change.mutate(
        {
          id: unit.id,
          change: {
            ...(renamed ? { name: name.trim() } : {}),
            kind: kind.trim(),
            ...(moved && parent ? { parent_id: parent } : {}),
            ...(moved && !parent ? { to_top: true } : {}),
          },
        },
        { onSuccess: () => done(renamed ? `${unit.name} is now ${name.trim()}.` : `${unit.name} is saved.`) },
      );
      return;
    }
    create.mutate(
      {
        name: name.trim(),
        kind: kind.trim() || undefined,
        description: description.trim() || undefined,
        parent_id: parent ?? undefined,
      },
      { onSuccess: () => done(`${name.trim()} is made.`) },
    );
  };

  return (
    <Modal opened onClose={onClose} radius="md" title={<Text fw={700}>{unit ? `Change ${unit.name}` : 'New unit'}</Text>}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) save();
        }}
      >
        <Stack gap="md">
          <TextInput
            label="Name"
            description={
              unit
                ? 'What steps offer work to. Steps that use the old name still reach this unit after a rename.'
                : 'What steps offer work to.'
            }
            placeholder="e.g. Accounting"
            value={name}
            onChange={(event) => setName(event.currentTarget.value)}
            maxLength={MAX_UNIT_NAME_LENGTH}
            required
            data-autofocus
          />
          {unit && (
            <FormerNames owner={{ kind: 'unit', id: unit.id }} current={unit.name} names={unit.former_names ?? []} canChange />
          )}
          {unit && <UnitSharingSection unit={unit} canChange />}
          <Select
            label="Inside"
            placeholder="At the top"
            description={parent ? unitPath(parent, units) : 'A unit at the top, such as the company.'}
            data={parentChoices(unit?.id ?? null, units)}
            value={parent}
            onChange={setParent}
            searchable
            clearable
            comboboxProps={{ withinPortal: true }}
          />
          <Autocomplete
            label="Type"
            placeholder="e.g. Department"
            description="A label for what the unit is. Pick one or type your own."
            data={UNIT_KINDS}
            value={kind}
            onChange={setKind}
            maxLength={MAX_KIND_LENGTH}
            comboboxProps={{ withinPortal: true }}
          />
          {!unit && (
            <Textarea
              label="Description"
              placeholder="What the unit does (optional)"
              value={description}
              onChange={(event) => setDescription(event.currentTarget.value)}
              autosize
              minRows={2}
            />
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={saving} disabled={!ready}>
              {unit ? 'Save' : 'Make unit'}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
