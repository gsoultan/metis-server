import { Accordion, Select, Stack, TextInput } from '@mantine/core';

import type { FormField } from '../FormBuilder';
import { VisualConditionBuilder } from '../LowCodeComponents';
import classes from './FormBuilder.module.css';

type DataSourceType = NonNullable<FormField['dataSource']>['type'];

/**
 * The settings most fields never need: checking the answer, showing the field
 * only sometimes, and loading a dropdown's choices from elsewhere. Closed until
 * asked for, so the common settings are what the card shows.
 */
export function FieldMoreOptions({ field, onUpdate }: { field: FormField; onUpdate: (updates: Partial<FormField>) => void }) {
  const source = field.dataSource?.type || 'static';
  return (
    <Accordion variant="default" chevronPosition="right" className={classes.more} multiple>
      <Accordion.Item value="check">
        <Accordion.Control>Check the answer</Accordion.Control>
        <Accordion.Panel>
          <Stack gap="md">
            <TextInput
              label="Pattern it must match"
              placeholder="e.g. ^[0-9]+$"
              description="A regular expression."
              value={field.validation?.pattern || ''}
              onChange={(e) => onUpdate({ validation: { ...field.validation, pattern: e.target.value } })}
            />
            <TextInput
              label="Message when it does not"
              placeholder="e.g. Use digits only"
              value={field.validation?.message || ''}
              onChange={(e) => onUpdate({ validation: { ...field.validation, message: e.target.value } })}
            />
            <TextInput
              label="Custom check"
              placeholder="value => value > 10"
              description="JavaScript, for checks a pattern cannot make."
              value={field.validation?.customJs || ''}
              onChange={(e) => onUpdate({ validation: { ...field.validation, customJs: e.target.value } })}
            />
          </Stack>
        </Accordion.Panel>
      </Accordion.Item>

      <Accordion.Item value="when">
        <Accordion.Control>Show or lock it only when…</Accordion.Control>
        <Accordion.Panel>
          <Stack gap="md">
            <VisualConditionBuilder
              title="HIDDEN IF"
              condition={field.logic?.hiddenIf || ''}
              onChange={(c) => onUpdate({ logic: { ...field.logic, hiddenIf: c } })}
            />
            <VisualConditionBuilder
              title="DISABLED IF"
              condition={field.logic?.disabledIf || ''}
              onChange={(c) => onUpdate({ logic: { ...field.logic, disabledIf: c } })}
            />
          </Stack>
        </Accordion.Panel>
      </Accordion.Item>

      {field.type === 'select' && (
        <Accordion.Item value="source">
          <Accordion.Control>Load the choices from elsewhere</Accordion.Control>
          <Accordion.Panel>
            <Stack gap="md">
              <Select
                label="Choices come from"
                data={[
                  { value: 'static', label: 'The list on this field' },
                  { value: 'variable', label: 'A value in the process' },
                  { value: 'endpoint', label: 'A web address' },
                ]}
                value={source}
                allowDeselect={false}
                comboboxProps={{ withinPortal: true }}
                onChange={(val) => val && onUpdate({ dataSource: { ...field.dataSource, type: val as DataSourceType } })}
              />
              {source === 'variable' && (
                <TextInput
                  label="Value holding the list"
                  placeholder="e.g. availableItems"
                  value={field.dataSource?.variableKey || ''}
                  onChange={(e) => onUpdate({ dataSource: { ...field.dataSource, type: source, variableKey: e.target.value } })}
                />
              )}
              {source === 'endpoint' && (
                <TextInput
                  label="Web address returning the list"
                  placeholder="https://api.example.com/items"
                  value={field.dataSource?.endpointUrl || ''}
                  onChange={(e) => onUpdate({ dataSource: { ...field.dataSource, type: source, endpointUrl: e.target.value } })}
                />
              )}
            </Stack>
          </Accordion.Panel>
        </Accordion.Item>
      )}
    </Accordion>
  );
}
