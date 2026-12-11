import { Radio, Stack } from '@mantine/core';

import type { NodeConfigProps } from '../PropertyPanel';
import { asNumber, asText, asTextMap } from '../../types/bpmn';
import { useAvailableData } from './AvailableData';
import { MappingTable } from './CommonProperties';
import { DecisionToApply } from './DecisionToApply';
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
  const chosen = asText(data.decision_key);
  const version = asNumber(data.decision_version);
  // What the chosen table takes and answers with, once it has been read.
  const shape = useAvailableData().decisions[chosen];
  const inputMapping = asTextMap(data.input_mapping);
  const outputMapping = asTextMap(data.output_mapping);

  return (
    <Stack gap="xl">
      <DecisionToApply chosen={chosen} version={version} onUpdate={onUpdate} />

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
