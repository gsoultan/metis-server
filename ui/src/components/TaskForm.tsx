import { 
  Stack, 
  TextInput, 
  NumberInput, 
  Select, 
  Checkbox, 
  Textarea, 
  Button, 
  Group, 
  Text,
  Divider,
  Grid,
  Tooltip,
  ActionIcon
} from '@mantine/core';
import type { ReactNode } from 'react';
import { type FormField } from './FormBuilder';
// Imported here rather than at the root: the date-picker stylesheet is only
// needed where a picker is, and importing it eagerly pulled the whole
// @mantine/dates chunk (~19 kB gzipped) onto the critical path for every
// visitor, picker or not.
import '@mantine/dates/styles.css';
import { DatePickerInput } from '@mantine/dates';
import { CheckCircle, Info } from 'lucide-react';
import { useTaskForm } from '../hooks/useTaskForm';
import { asText, asNumber } from '../types/bpmn';

const FORM_BREAKPOINTS = { xs: '320px', sm: '520px', md: '720px', lg: '960px', xl: '1200px' };

interface TaskFormProps {
  fields: FormField[];
  variables: Record<string, unknown>;
  onSubmit: (values: Record<string, unknown>) => void;
  loading?: boolean;
  /**
   * What the button that sends the form says and looks like, where the form
   * is not finishing a task. Left out, it completes one.
   */
  submit?: { label: string; icon?: ReactNode; color?: string };
  /** Shown beside the button as Cancel, where the form sits in a dialog. */
  onCancel?: () => void;
}

export function TaskForm({ fields, variables, onSubmit, loading, submit, onCancel }: TaskFormProps) {
  const {
    values,
    errors,
    visibleFields,
    handleSubmit,
    handleChange,
    handleBlur,
    isDisabled,
    getSelectOptions,
  } = useTaskForm(fields, variables, onSubmit);

  const renderFieldControl = (field: FormField, disabled: boolean) => {
    const rendererRegistry = {
      text: () => (
        <TextInput
          label={field.label}
          description={field.description}
          placeholder={field.placeholder}
          required={field.required}
          disabled={disabled}
          error={errors[field.id]}
          value={asText(values[field.id])}
          onChange={(event) => handleChange(field.id, event.target.value)}
          onBlur={() => handleBlur(field.id)}
        />
      ),
      textarea: () => (
        <Textarea
          label={field.label}
          description={field.description}
          placeholder={field.placeholder}
          required={field.required}
          disabled={disabled}
          error={errors[field.id]}
          minRows={3}
          value={asText(values[field.id])}
          onChange={(event) => handleChange(field.id, event.target.value)}
          onBlur={() => handleBlur(field.id)}
        />
      ),
      number: () => (
        <NumberInput
          label={field.label}
          description={field.description}
          placeholder={field.placeholder}
          required={field.required}
          disabled={disabled}
          error={errors[field.id]}
          value={asNumber(values[field.id])}
          onChange={(value) => handleChange(field.id, value)}
          onBlur={() => handleBlur(field.id)}
        />
      ),
      date: () => (
        <DatePickerInput
          label={field.label}
          description={field.description}
          placeholder={field.placeholder}
          required={field.required}
          disabled={disabled}
          error={errors[field.id]}
          value={values[field.id] ? new Date(asText(values[field.id])) : null}
          onChange={(value) => handleChange(field.id, value)}
          onBlur={() => handleBlur(field.id)}
        />
      ),
      select: () => (
        <Select
          label={field.label}
          description={field.description}
          placeholder={field.placeholder || 'Choose one'}
          required={field.required}
          disabled={disabled}
          error={errors[field.id]}
          data={getSelectOptions(field)}
          value={asText(values[field.id]) || null}
          onChange={(value) => handleChange(field.id, value)}
          onBlur={() => handleBlur(field.id)}
        />
      ),
      boolean: () => (
        <Checkbox
          label={field.label}
          description={field.description}
          disabled={disabled}
          checked={!!values[field.id]}
          onChange={(event) => handleChange(field.id, event.target.checked)}
          onBlur={() => handleBlur(field.id)}
          mt="md"
        />
      ),
    };

    const renderer = rendererRegistry[field.type as keyof typeof rendererRegistry];
    return renderer ? renderer() : null;
  };

  if (fields.length === 0) {
    return (
        <Stack align="center" py="xl">
            <Text size="sm" c="dimmed">{submit ? 'Nothing is asked for.' : 'No inputs required for this task.'}</Text>
            <Button 
                onClick={() => onSubmit({})} 
                loading={loading}
                color={submit?.color}
                leftSection={submit ? submit.icon : <CheckCircle size={16} />}
            >
                {submit?.label ?? 'Complete Task'}
            </Button>
        </Stack>
    );
  }

  return (
    <form onSubmit={handleSubmit}>
      {/* The grid answers to its own width, not the window's: beside the
          diagram or in a narrow dialog the questions stack in one column, and
          two fields share a row only where both have room to breathe. */}
      <Grid type="container" breakpoints={FORM_BREAKPOINTS} gap="lg">
        {visibleFields.map((field) => {
          const disabled = isDisabled(field);
          const span = field.gridSpan || 1;

          if (field.type === 'section') {
            return (
              <Grid.Col key={field.id} span={12}>
                <Divider 
                  my="xs" 
                  label={
                    <Group gap={4}>
                      <Text fw={700} size="sm">{field.label}</Text>
                      {field.description && (
                        <Tooltip label={field.description}>
                          <ActionIcon aria-label="Details" variant="transparent" color="gray" size="xs">
                            <Info size={14} />
                          </ActionIcon>
                        </Tooltip>
                      )}
                    </Group>
                  } 
                  labelPosition="left" 
                />
              </Grid.Col>
            );
          }

          return (
            <Grid.Col key={field.id} span={span === 1 ? { base: 12, sm: 6 } : 12}>
              {renderFieldControl(field, disabled)}
            </Grid.Col>
          );
        })}
      </Grid>
      
      <Divider mt="xl" mb="md" />
      
      <Group justify="flex-end">
        {onCancel && <Button variant="default" onClick={onCancel} disabled={loading}>Cancel</Button>}
        <Button 
          type="submit" 
          loading={loading}
          color={submit?.color}
          leftSection={submit ? submit.icon : <CheckCircle size={16} />}
        >
          {submit?.label ?? 'Complete Task'}
        </Button>
      </Group>
    </form>
  );
}
