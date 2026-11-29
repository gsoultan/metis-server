import { Alert, Grid, NumberInput, Radio, Select, Stack, Text } from '@mantine/core';

import { decisionOptions } from '../../domain/decisionPicker';
import { useDecisionSummaries } from '../../hooks/useDecisions';
import type { NodeConfigProps } from '../PropertyPanel';
import { asNumber, asText, asTextMap } from '../../types/bpmn';
import { useAvailableData } from './AvailableData';
import { MappingTable } from './CommonProperties';
import { InputRows, OutputRows } from './MappingRows';
import { LoopSettings } from './LoopSettings';
import { PropertySection } from './PropertySection';

/**
 * A step that looks something up in a decision table.
 *
 * The table decides; this step says which one to ask and what to call the
 * answer. That is the whole of it, so the form says it in those terms rather
 * than as "DMN Configuration" and a "Decision Key".
 */
export function BusinessRuleTaskConfig({ data, onUpdate }: NodeConfigProps) {
  // Every decision of the project, once each: the picker was filled from the
  // first page of the list — 25 rows, a row per version — so a decision saved
  // twice was offered twice, which the Select refuses, and a decision past the
  // first 25 rows could not be chosen.
  const { data: listed } = useDecisionSummaries();
  const chosen = asText(data.decision_key);
  const options = decisionOptions(listed?.items ?? [], chosen);
  const version = asNumber(data.decision_version);
  // What the chosen table takes and answers with, once it has been read.
  const shape = useAvailableData().decisions[chosen];
  const inputMapping = asTextMap(data.input_mapping);
  const outputMapping = asTextMap(data.output_mapping);

  return (
    <Stack gap="xl">
      <PropertySection
        title="The decision to apply"
        hint="Its results are added to the process. Version 0 is the live version, which is almost always the one to use."
      >
        <Grid gap="sm" align="flex-end">
          <Grid.Col span={8}>
          <Select
            label="Decision table"
            placeholder={options.length ? 'Choose a decision' : 'No decisions in this project yet'}
            data={options}
            value={chosen || null}
            onChange={(value) => onUpdate({ decision_key: value })}
            disabled={options.length === 0}
            searchable
            clearable
          />
          </Grid.Col>
          <Grid.Col span={4}>
          <NumberInput
            label="Version"
            placeholder="Live"
            min={0}
            value={version}
            onChange={(value) => onUpdate({ decision_version: Number(value) || 0 })}
          />
          </Grid.Col>
        </Grid>
        {listed?.truncated && (
          <Text size="xs" c="dimmed">
            This project has {listed.total} decisions; the list holds the first {listed.items.length}, in order of key.
          </Text>
        )}

        {!chosen && (
          <Alert variant="light" color="orange" p="xs">
            <Text size="xs">
              Without a decision this step does nothing and the process carries straight on.
            </Text>
          </Alert>
        )}
      </PropertySection>

      {shape && shape.inputs.length > 0 && (
        <PropertySection
          title="What goes in"
          hint="Each input of the table, and the value from this process that fills it."
        >
          <InputRows
            inputs={shape.inputs}
            inputLabel="Table input"
            mapping={inputMapping}
            onUpdate={(mapping) => onUpdate({ input_mapping: mapping })}
          />
        </PropertySection>
      )}

      {shape && shape.outputs.length > 0 && (
        <PropertySection
          title="What comes out"
          hint="The table's answers, kept under these names for the steps after this one."
        >
          <OutputRows
            outputs={shape.outputs.map((output) => output.name)}
            outputLabel="Table answer"
            mapping={outputMapping}
            onUpdate={(mapping) => onUpdate({ output_mapping: mapping })}
          />
        </PropertySection>
      )}

      {!shape && (
        // The table has not been read (or none is chosen), so its names are
        // not known and have to be typed. Each table lists the name that
        // arrives first and where it comes from second, which is the way
        // round the engine stores a mapping.
        <PropertySection
          title="If the names differ"
          hint="Only needed when the table's columns are named differently from your data. Leave both empty otherwise."
        >
          <MappingTable
            title="SENDING IN"
            sourceLabel="The table's input"
            targetLabel="From the process"
            mapping={inputMapping}
            onUpdate={(mapping) => onUpdate({ input_mapping: mapping })}
          />

          <MappingTable
            title="STORING THE ANSWER"
            sourceLabel="Store it as"
            targetLabel="From the table's answer"
            mapping={outputMapping}
            onUpdate={(mapping) => onUpdate({ output_mapping: mapping })}
          />
        </PropertySection>
      )}

      {chosen && (
        <PropertySection
          title="When no rule matches"
          hint="A table is allowed to have no answer. This says what the process does then."
        >
          <Radio.Group
            aria-label="When no rule matches"
            value={asText(data.on_no_match) === 'fail' ? 'fail' : 'continue'}
            onChange={(value) => onUpdate({ on_no_match: value === 'fail' ? 'fail' : undefined })}
          >
            <Stack gap="xs">
              <Radio
                value="continue"
                label="Carry on with empty answers"
                description="The answers are cleared, so a later step never reads one from an earlier pass."
              />
              <Radio
                value="fail"
                label="Stop the step"
                description="The process stays where it was and the person or system that advanced it is told why."
              />
            </Stack>
          </Radio.Group>
        </PropertySection>
      )}

      <LoopSettings data={data} onUpdate={onUpdate} />
    </Stack>
  );
}
