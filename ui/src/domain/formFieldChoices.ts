import type { DecisionShape } from './dataFlow';

/** One choice of a dropdown field: what is saved, and what the person reads. */
export interface FieldOption {
  value: string;
  label: string;
}

/** A decision table's condition column that a form field can take its choices from. */
export interface DecisionColumnChoice {
  decisionKey: string;
  /** The table's name, or its key where the name is not known. */
  decisionName: string;
  /** The name the table reads, which is also the field's name. */
  name: string;
  /** The column's heading, such as "Department". */
  label: string;
  values: string[];
}

/**
 * Every condition column of the diagram's decision tables that tests for a
 * list of plain values, table by table. What a dropdown field can be filled
 * from without a value being typed by hand.
 */
export function decisionColumns(decisions: Record<string, DecisionShape>): DecisionColumnChoice[] {
  const columns: DecisionColumnChoice[] = [];
  for (const [decisionKey, shape] of Object.entries(decisions)) {
    for (const choice of shape.choices ?? []) {
      columns.push({ decisionKey, decisionName: shape.name || decisionKey, ...choice });
    }
  }
  return columns;
}

/** The columns that read the value a field with this name fills. */
export function columnsReading(name: string, decisions: Record<string, DecisionShape>): DecisionColumnChoice[] {
  const wanted = name.trim();
  if (wanted === '') return [];
  return decisionColumns(decisions).filter((column) => column.name === wanted);
}

/**
 * How a value reads to a person: `finance` as "Finance", `spv-jakarta` as
 * "Spv jakarta". A label already written for the value is kept.
 */
export function readableValue(value: string): string {
  const words = value.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return words === '' ? value : words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * The choices a dropdown offers for a table's values, in the table's order.
 * A label somebody already wrote for one of them is kept, so taking the
 * table's values again does not throw away "HR (no approval rule)".
 */
export function optionsFromValues(values: string[], current: FieldOption[] = []): FieldOption[] {
  return values.map((value) => {
    const written = current.find((option) => option.value === value)?.label;
    return { value, label: written && written.trim() !== '' ? written : readableValue(value) };
  });
}

/** Whether a dropdown already offers exactly the table's values, in any order. */
export function offersExactly(options: FieldOption[] | undefined, values: string[]): boolean {
  const offered = (options ?? []).map((option) => option.value).filter((value) => value !== '');
  if (offered.length !== values.length) return false;
  return values.every((value) => offered.includes(value));
}

/**
 * The table's values a dropdown leaves out, and the values it offers that no
 * line of the table tests for. Either is a request the table cannot route.
 */
export function choiceDrift(options: FieldOption[] | undefined, values: string[]): { missing: string[]; unknown: string[] } {
  const offered = (options ?? []).map((option) => option.value).filter((value) => value !== '');
  return {
    missing: values.filter((value) => !offered.includes(value)),
    unknown: offered.filter((value) => !values.includes(value)),
  };
}
