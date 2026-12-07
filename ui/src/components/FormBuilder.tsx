import { Box, Button, Center, Group, SegmentedControl, Stack, Text } from '@mantine/core';
import { Eye, PencilLine, Plus } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { useState, type ReactNode } from 'react';

import { FieldCard } from './formBuilder/FieldCard';
import classes from './formBuilder/FormBuilder.module.css';
import { TaskForm } from './TaskForm';

export interface FormField {
  id: string;
  label: string;
  type: 'text' | 'number' | 'date' | 'select' | 'boolean' | 'textarea' | 'section';
  placeholder?: string;
  description?: string;
  defaultValue?: unknown;
  required?: boolean;
  gridSpan?: number; // 1 or 2
  options?: { value: string; label: string }[];
  validation?: {
    pattern?: string;
    message?: string;
    customJs?: string;
  };
  logic?: {
    hiddenIf?: string;
    disabledIf?: string;
  };
  dataSource?: {
    type: 'static' | 'variable' | 'endpoint';
    variableKey?: string;
    endpointUrl?: string;
  };
}

interface FormBuilderProps {
  fields: FormField[];
  onChange: (fields: FormField[]) => void;
  /** What the preview's button says, where the form does not finish a task. */
  previewSubmit?: { label: string; icon?: ReactNode; color?: string };
}

type View = 'build' | 'preview';

/**
 * The fields a form asks for, one card each, and how the form will look.
 *
 * A card shows what the field is at a glance — its question, its kind, its
 * name — and opens to edit it. One is open at a time, so a form of six fields
 * reads as six lines rather than six screens of settings.
 */
export function FormBuilder({ fields, onChange, previewSubmit }: FormBuilderProps) {
  const [view, setView] = useState<View>('build');
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  const addField = () => {
    const newField: FormField = {
      id: `field_${uuidv4().substring(0, 8)}`,
      label: 'New field',
      type: 'text',
      required: false,
    };
    onChange([...fields, newField]);
    setOpenIndex(fields.length);
  };

  // By place, not by name. A name is typed a letter at a time, and on the way
  // it can spell another field's name: found by name, the two were then
  // renamed, edited and deleted as one.
  const removeField = (index: number) => {
    onChange(fields.filter((_, at) => at !== index));
    setOpenIndex((open) => (open === null || open === index ? null : open > index ? open - 1 : open));
  };

  const updateField = (index: number, updates: Partial<FormField>) => {
    onChange(fields.map((f, at) => (at === index ? { ...f, ...updates } : f)));
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= fields.length || from === to) return;
    const next = [...fields];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
    // The open card stays open wherever it moves to, and so does the one it passed.
    setOpenIndex((open) => {
      if (open === null) return null;
      if (open === from) return to;
      if (from < open && open <= to) return open - 1;
      if (to <= open && open < from) return open + 1;
      return open;
    });
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
    move(draggedIndex, index);
    setDraggedIndex(index);
  };

  const countLabel = fields.filter((field) => field.type !== 'section').length;

  return (
    <Stack gap="md">
      <SegmentedControl
        fullWidth
        radius="md"
        value={view}
        onChange={(value) => setView(value as View)}
        aria-label="Build the form or preview it"
        data={[
          {
            value: 'build',
            label: (
              <Center style={{ gap: 8 }}>
                <PencilLine size={14} aria-hidden />
                <span>Build</span>
              </Center>
            ),
          },
          {
            value: 'preview',
            label: (
              <Center style={{ gap: 8 }}>
                <Eye size={14} aria-hidden />
                <span>Preview</span>
              </Center>
            ),
          },
        ]}
      />

      {view === 'build' ? (
        <Stack gap="sm">
          {fields.length === 0 ? (
            <Box className={classes.empty}>
              <Text size="sm" fw={600}>Nothing is asked yet</Text>
              <Text size="xs" c="dimmed" mt={4}>
                Add a field for each thing the person has to tell you.
              </Text>
            </Box>
          ) : (
            <>
              <Group justify="space-between" gap="xs">
                <Text size="xs" c="dimmed">
                  {countLabel === 1 ? '1 field' : `${countLabel} fields`} · drag to reorder, click to edit
                </Text>
              </Group>
              {fields.map((field, index) => (
                <FieldCard
                  // By place, not by name: the name is typed into a box in
                  // this card, and a key that changed with every letter put
                  // a new box there and took the cursor out of it.
                  key={index}
                  field={field}
                  open={openIndex === index}
                  dragging={draggedIndex === index}
                  onToggle={() => setOpenIndex((open) => (open === index ? null : index))}
                  onUpdate={(updates) => updateField(index, updates)}
                  onRemove={() => removeField(index)}
                  onMoveUp={index === 0 ? undefined : () => move(index, index - 1)}
                  onMoveDown={index === fields.length - 1 ? undefined : () => move(index, index + 1)}
                  onDragStart={(e) => {
                    setDraggedIndex(index);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDragEnd={() => setDraggedIndex(null)}
                />
              ))}
            </>
          )}
          <Button
            variant="default"
            className={classes.add}
            leftSection={<Plus size={16} />}
            onClick={addField}
            fullWidth
            mt={4}
          >
            Add a field
          </Button>
        </Stack>
      ) : (
        <Box className={classes.preview}>
          <Text size="xs" c="dimmed" mb="sm">
            What a person sees when they fill it in. Nothing typed here is sent.
          </Text>
          <Box className={classes.previewForm}>
            <TaskForm fields={fields} variables={{}} onSubmit={() => undefined} submit={previewSubmit} />
          </Box>
        </Box>
      )}
    </Stack>
  );
}
