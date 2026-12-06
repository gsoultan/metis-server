import { useState } from 'react';
import {
  Paper,
  Stack,
  Group,
  Text,
  Grid,
  Select,
  Box,
  Autocomplete,
  Chip,
  Tooltip,
  ActionIcon,
  Button,
  Code as MantineCode
} from '@mantine/core';
import { HelpCircle, Zap, Plus, Trash2 } from 'lucide-react';
import { useAvailableData } from './properties/AvailableData';
import { ValuePicker } from './properties/ValuePicker';
import { buildCondition, isTooRichForBuilder, parseCondition, type ComparisonOperator } from '../domain/conditionExpression';

/** One row of a mapping table: this variable goes out as that field. */
export interface DataMapping {
  source: string;
  target: string;
}

export function HelpTooltip({ label, link }: { label: string, link?: string }) {
  return (
    <Tooltip 
      label={
        <Stack gap={4}>
          <Text size="xs">{label}</Text>
          {link && <Text size="xs" c="blue.4" td="underline">Learn More</Text>}
        </Stack>
      } 
      multiline 
      w={220} 
      withArrow
    >
      <ActionIcon aria-label="Help mapping" 
        variant="subtle" 
        size="xs" 
        color="gray"
        component={link ? 'a' : 'div'}
        href={link}
        target="_blank"
      >
        <HelpCircle size={14} />
      </ActionIcon>
    </Tooltip>
  );
}

export function VariablePicker({ 
  value, 
  onChange, 
  label, 
  description,
  placeholder = "Choose a value",
  required = false
}: { 
  value: string, 
  onChange: (val: string) => void,
  label: string,
  description?: string,
  placeholder?: string,
  required?: boolean
}) {
  // Offers what reaches the step or path being edited. It used to offer five
  // names written into this file (amount, status, approvalStatus, initiator,
  // retryCount), whatever the process in front of the author held.
  return (
    <ValuePicker
      label={
        <Group gap={4} wrap="nowrap">
          <Text size="sm" fw={500}>{label}</Text>
          <HelpTooltip label="Choose a value that reaches this point of the process, or type a name." />
        </Group>
      }
      description={description}
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      required={required}
    />
  );
}

export function VisualConditionBuilder({
  condition = '',
  onChange,
  title = "CONDITION BUILDER"
}: {
  condition?: string,
  onChange: (c: string) => void,
  title?: string
}) {
  // The builder emits FEEL, never JavaScript — the server refuses `js:`
  // conditions by default. Legacy stored conditions (js: or bare var=value)
  // still open for editing; saving rewrites them in FEEL.
  const parsed = parseCondition(condition);

  // A condition that exists but is more than three fields can hold — a
  // compound expression, or JavaScript doing real work. Editing it here would
  // replace it with whatever the empty fields happened to build, so the
  // builder shows it instead and asks before discarding it.
  const tooRichToEdit = isTooRichForBuilder(condition);

  const [variable, setVariable] = useState(parsed?.variable || '');
  const [operator, setOperator] = useState<ComparisonOperator>(parsed?.operator || '==');
  const [value, setValue] = useState(parsed?.value || '');

  const update = (v: string, o: ComparisonOperator, val: string) => {
    onChange(buildCondition({ variable: v, operator: o, value: val }));
  };

  // What the chosen value is known to hold: the choices of the form field
  // that fills it, or what the decision table answers with.
  const chosen = useAvailableData().variables.find((candidate) => candidate.name === variable);
  const knownValues = chosen?.options ?? [];

  return (
    <Paper withBorder p="md" bg="var(--app-surface-subtle)" radius="md">
      <Stack gap="sm">
        <Text size="xs" fw={700} c="dimmed">{title}</Text>

        {tooRichToEdit && (
          <Box p="xs" bg="var(--mantine-color-body)" style={{ border: '1px solid var(--mantine-color-yellow-4)', borderRadius: '4px' }}>
            <Stack gap={6}>
              <Text size="xs" fw={600}>This condition is too detailed for the simple editor</Text>
              <MantineCode block>{condition}</MantineCode>
              <Text size="xs" c="dimmed">
                It is kept exactly as written. Replacing it starts a simple
                comparison from scratch, and this expression is lost.
              </Text>
              <Button
                variant="light"
                color="yellow"
                size="xs"
                onClick={() => {
                  setVariable('');
                  setOperator('==');
                  setValue('');
                  onChange('');
                }}
              >
                Replace with a simple comparison
              </Button>
            </Stack>
          </Box>
        )}

        {!tooRichToEdit && (
        <Grid gap="xs" align="flex-end">
          <Grid.Col span={12}>
            <VariablePicker
              label="Variable"
              value={variable}
              onChange={(v) => {
                setVariable(v);
                update(v, operator, value);
              }}
            />
          </Grid.Col>
          <Grid.Col span={5}>
            <Select
              label="Operator"
              data={[
                {value: '==', label: 'is equal to'},
                {value: '!=', label: 'is not equal to'},
                {value: '>', label: 'is greater than'},
                {value: '<', label: 'is less than'},
                {value: '>=', label: 'is greater or equal'},
                {value: '<=', label: 'is less or equal'},
              ]}
              value={operator}
              onChange={(v) => {
                const next = (v as ComparisonOperator) || '==';
                setOperator(next);
                update(variable, next, value);
              }}
            />
          </Grid.Col>
          <Grid.Col span={7}>
            <Autocomplete
              label="Value"
              placeholder={knownValues.length > 0 ? 'Choose a value' : 'e.g. 1000 or approved'}
              data={knownValues}
              value={value}
              onChange={(next) => {
                setValue(next);
                update(variable, operator, next);
              }}
            />
          </Grid.Col>
        </Grid>
        )}

        {!tooRichToEdit && chosen && (
          <Stack gap={6}>
            <Text size="xs" c="dimmed">
              <MantineCode>{chosen.name}</MantineCode> comes from <b>{chosen.producedBy}</b>
              {chosen.mayBeEmpty === true ? '. It is empty when the table matches no rule' : ''}
              {chosen.always === false ? '. Only some paths to here set it' : ''}
              {knownValues.length > 0 ? '. Its known values:' : '.'}
            </Text>
            {knownValues.length > 0 && (
              <Group gap={6}>
                {knownValues.map((known) => (
                  <Chip
                    key={known}
                    size="xs"
                    checked={value === known}
                    onChange={() => {
                      setValue(known);
                      update(variable, operator, known);
                    }}
                  >
                    {known}
                  </Chip>
                ))}
              </Group>
            )}
          </Stack>
        )}

        {!tooRichToEdit && (
          <Box p="xs" bg="var(--mantine-color-body)" style={{ border: '1px dashed var(--mantine-color-default-border)', borderRadius: '4px' }}>
            <Text size="xs" c="dimmed">Resulting expression:</Text>
            <MantineCode block>{condition || '(empty)'}</MantineCode>
          </Box>
        )}
      </Stack>
    </Paper>
  );
}

export function VisualDataMapper({
  mappings = [],
  onUpdate,
  sourceOptions = [],
  targetOptions = [],
  title = "DATA MAPPING",
  sourceLabel = "Process Variable",
  targetLabel = "Target Field"
}: {
  mappings: DataMapping[],
  onUpdate: (m: DataMapping[]) => void,
  sourceOptions?: string[],
  targetOptions?: string[],
  title?: string,
  sourceLabel?: string,
  targetLabel?: string
}) {
  const addMapping = () => {
    onUpdate([...mappings, { source: '', target: '' }]);
  };

  const removeMapping = (index: number) => {
    onUpdate(mappings.filter((_, i) => i !== index));
  };

  const updateMapping = (index: number, key: string, value: string) => {
    const next = [...mappings];
    next[index] = { ...next[index], [key]: value };
    onUpdate(next);
  };

  return (
    <Paper withBorder p="md" bg="var(--app-surface-subtle)" radius="md">
      <Stack gap="sm">
        <Group justify="space-between">
          <Text size="xs" fw={700} c="dimmed">{title}</Text>
          <Button variant="subtle" size="xs" leftSection={<Plus size={14} />} onClick={addMapping}>
            Add Mapping
          </Button>
        </Group>

        {mappings.length === 0 ? (
          <Box py="md" style={{ textAlign: 'center', border: '1px dashed var(--mantine-color-default-border)', borderRadius: '4px' }}>
            <Text size="xs" c="dimmed">No mappings defined yet.</Text>
          </Box>
        ) : (
          <Stack gap="xs">
            {mappings.map((m, i) => (
              <Group key={i} grow align="flex-end" gap="xs">
                <Autocomplete
                  label={i === 0 ? sourceLabel : null}
                  placeholder="Source variable"
                  data={sourceOptions}
                  value={m.source}
                  onChange={(v) => updateMapping(i, 'source', v)}
                  size="xs"
                />
                <Box style={{ flex: '0 0 20px', textAlign: 'center', marginBottom: '8px' }}>
                   <Zap size={14} color="var(--mantine-color-teal-6)" />
                </Box>
                <Autocomplete
                  label={i === 0 ? targetLabel : null}
                  placeholder="Target field"
                  data={targetOptions}
                  value={m.target}
                  onChange={(v) => updateMapping(i, 'target', v)}
                  size="xs"
                />
                <ActionIcon aria-label="Delete mapping" color="red" variant="subtle" onClick={() => removeMapping(i)} mb={4}>
                  <Trash2 size={14} />
                </ActionIcon>
              </Group>
            ))}
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}
