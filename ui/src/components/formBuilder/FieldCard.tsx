import { ActionIcon, Badge, Box, Button, Group, Menu, Text, ThemeIcon, UnstyledButton } from '@mantine/core';
import { ArrowDown, ArrowUp, ChevronDown, Ellipsis, GripVertical, Table2, Trash2 } from 'lucide-react';

import { offersExactly, columnsReading } from '../../domain/formFieldChoices';
import type { FormField } from '../FormBuilder';
import { useAvailableData } from '../properties/AvailableData';
import { FieldSettings } from './FieldSettings';
import { kindOf } from './fieldKinds';
import classes from './FormBuilder.module.css';

interface FieldCardProps {
  field: FormField;
  open: boolean;
  dragging: boolean;
  onToggle: () => void;
  onUpdate: (updates: Partial<FormField>) => void;
  onRemove: () => void;
  /** Left out for the first field. */
  onMoveUp?: () => void;
  /** Left out for the last field. */
  onMoveDown?: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragEnd: () => void;
}

/** One field: a line saying what it is, which opens to edit it. */
export function FieldCard({
  field,
  open,
  dragging,
  onToggle,
  onUpdate,
  onRemove,
  onMoveUp,
  onMoveDown,
  onDragStart,
  onDragOver,
  onDragEnd,
}: FieldCardProps) {
  const kind = kindOf(field.type);
  const KindIcon = kind.icon;
  const { decisions } = useAvailableData();
  const columns = columnsReading(field.id, decisions);
  const followsTable =
    field.type === 'select' && columns.some((column) => offersExactly(field.options, column.values));
  const title = field.label.trim() || 'Untitled field';
  const isSection = field.type === 'section';

  return (
    <Box
      className={classes.card}
      data-open={open || undefined}
      data-dragging={dragging || undefined}
      onDragOver={onDragOver}
    >
      <div className={classes.summary}>
        <div
          className={classes.grip}
          draggable
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          aria-hidden
          title="Drag to reorder"
        >
          <GripVertical size={16} />
        </div>
        <UnstyledButton
          className={classes.toggle}
          onClick={onToggle}
          aria-expanded={open}
          aria-label={`${title}, ${kind.label}${field.required ? ', required' : ''}`}
        >
          <ThemeIcon variant="light" color={isSection ? 'gray' : 'indigo'} radius="md" size={34}>
            <KindIcon size={16} />
          </ThemeIcon>
          <Box style={{ flex: 1, minWidth: 0 }}>
            <Group gap={6} wrap="nowrap">
              <Text size="sm" fw={600} truncate tt={isSection ? 'uppercase' : undefined}>
                {title}
              </Text>
              {field.required && !isSection && (
                <Text span c="red.6" fw={700} size="sm" aria-hidden>
                  *
                </Text>
              )}
            </Group>
            <Group gap={6} wrap="nowrap" mt={2}>
              <Text size="xs" c="dimmed" truncate>
                {isSection ? kind.label : `${kind.label} · `}
                {!isSection && (
                  <Text span size="xs" ff="monospace">
                    {field.id || 'no name yet'}
                  </Text>
                )}
              </Text>
              {followsTable && (
                <Badge
                  size="xs"
                  variant="light"
                  color="indigo"
                  radius="sm"
                  tt="none"
                  style={{ flexShrink: 0 }}
                  leftSection={<Table2 size={10} />}
                  aria-label="Choices come from a decision table"
                >
                  from table
                </Badge>
              )}
            </Group>
          </Box>
          <ChevronDown size={16} className={classes.chevron} aria-hidden />
        </UnstyledButton>
        <Menu position="bottom-end" withinPortal shadow="md">
          <Menu.Target>
            <ActionIcon variant="subtle" color="gray" aria-label={`More for ${title}`}>
              <Ellipsis size={16} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item leftSection={<ArrowUp size={14} />} disabled={!onMoveUp} onClick={onMoveUp}>
              Move up
            </Menu.Item>
            <Menu.Item leftSection={<ArrowDown size={14} />} disabled={!onMoveDown} onClick={onMoveDown}>
              Move down
            </Menu.Item>
            <Menu.Divider />
            <Menu.Item color="red" leftSection={<Trash2 size={14} />} onClick={onRemove}>
              Remove field
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </div>

      {open && (
        <div className={classes.body}>
          <FieldSettings field={field} onUpdate={onUpdate} />
          <Group justify="space-between">
            <Button variant="subtle" color="red" size="xs" leftSection={<Trash2 size={14} />} onClick={onRemove}>
              Remove field
            </Button>
            <Button variant="light" size="xs" onClick={onToggle}>
              Done
            </Button>
          </Group>
        </div>
      )}
    </Box>
  );
}
