import { ActionIcon, Stack, Text, TextInput, Tooltip } from '@mantine/core';
import { ArrowLeft, ArrowRight, Check, RotateCcw, X } from 'lucide-react';

import {
  keptOutputs,
  outputMappingOf,
  withInputSource,
  type StepMapping,
} from '../../domain/stepMappings';
import { useAvailableData } from './AvailableData';
import classes from './MappingRows.module.css';
import { ValuePicker } from './ValuePicker';

interface InputRowsProps {
  /** The names the step takes: a table's inputs. */
  inputs: string[];
  mapping: StepMapping;
  onUpdate: (mapping: StepMapping) => void;
  inputLabel: string;
}

/**
 * What goes into a step: each name it takes, and the value of the process that
 * fills it.
 *
 * The step's own names are fixed on the left, because they are the table's and
 * not the author's to spell. The arrow points the way the data moves. A name
 * the process already has a value for is filled from it without being asked,
 * which is why most steps show nothing to do here.
 */
export function InputRows({ inputs, mapping, onUpdate, inputLabel }: InputRowsProps) {
  const available = useAvailableData().variables.map((variable) => variable.name);
  const mapped = Object.keys(mapping).length > 0;

  return (
    <Stack gap={6}>
      <div className={classes.head}>
        <span>{inputLabel}</span>
        <span />
        <span>From the process</span>
        <span />
      </div>
      {inputs.map((input) => {
        const source = mapping[input] ?? (!mapped && available.includes(input) ? input : '');
        const filledByName = !(input in mapping) && source === input;
        return (
          <div className={classes.row} key={input}>
            <span className={classes.fixed} title={input}>{input}</span>
            <span className={classes.arrow}><ArrowLeft size={14} aria-hidden /></span>
            <ValuePicker
              aria-label={`Where ${input} comes from`}
              size="xs"
              // Until a step maps something it is sent every value, so an
              // input nobody chose is still filled by the value of its name.
              placeholder={mapped ? 'Choose a value' : `${input}, if there is one`}
              value={source}
              onChange={(next) => onUpdate(withInputSource(mapping, inputs, available, input, next))}
            />
            {filledByName ? (
              <Tooltip label="Filled from the value of the same name">
                <Check size={14} color="var(--mantine-color-teal-6)" aria-label="Filled by name" />
              </Tooltip>
            ) : (
              <span />
            )}
          </div>
        );
      })}
      {mapped && inputs.some((input) => !(input in mapping)) && (
        <Text size="xs" c="orange">
          An input with nothing chosen is sent empty, and the table decides without it.
        </Text>
      )}
    </Stack>
  );
}

interface OutputRowsProps {
  /** The names in the step's answer: a table's result columns. */
  outputs: string[];
  mapping: StepMapping;
  onUpdate: (mapping: StepMapping) => void;
  outputLabel: string;
}

/**
 * What comes out of a step: each result, and the name the process keeps it
 * under for the steps after this one.
 */
export function OutputRows({ outputs, mapping, onUpdate, outputLabel }: OutputRowsProps) {
  const rows = keptOutputs(mapping, outputs);
  const change = (output: string, keptAs: string) =>
    onUpdate(outputMappingOf(rows.map((row) => (row.output === output ? { ...row, keptAs } : row))));

  return (
    <Stack gap={6}>
      <div className={classes.head}>
        <span>{outputLabel}</span>
        <span />
        <span>Keep as</span>
        <span />
      </div>
      {rows.map((row) => (
        <div className={classes.row} key={row.output}>
          <span className={classes.fixed} title={row.output}>{row.output}</span>
          <span className={classes.arrow}><ArrowRight size={14} aria-hidden /></span>
          <TextInput
            aria-label={`The name ${row.output} is kept as`}
            size="xs"
            placeholder="Not kept"
            value={row.keptAs}
            onChange={(event) => change(row.output, event.currentTarget.value)}
          />
          {row.keptAs === '' ? (
            <Tooltip label="Keep it, under its own name">
              <ActionIcon aria-label={`Keep ${row.output}`} variant="subtle" color="gray" size="sm" onClick={() => change(row.output, row.output)}>
                <RotateCcw size={13} />
              </ActionIcon>
            </Tooltip>
          ) : (
            <Tooltip label="Do not keep it">
              <ActionIcon aria-label={`Do not keep ${row.output}`} variant="subtle" color="gray" size="sm" onClick={() => change(row.output, '')}>
                <X size={13} />
              </ActionIcon>
            </Tooltip>
          )}
        </div>
      ))}
    </Stack>
  );
}
