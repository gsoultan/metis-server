/**
 * A step's mappings as the engine reads them: target → source.
 *
 * The key is the name the value arrives under (the table's input, the variable
 * kept in the process) and the value is where it comes from, a name or an
 * expression. The decision and call-activity tables used to label their key
 * column as the source, so a mapping written by the labels was stored the
 * wrong way round and the step was sent nothing under the names it reads.
 */
export type StepMapping = Record<string, string>;

/**
 * A decision step's inputs after one of them is given a source.
 *
 * Once a step maps any input the engine sends only what is mapped, so choosing
 * the source of one would silently stop sending the rest. Every other input
 * that a value of the same name can fill is therefore written as well, as
 * itself. An empty source removes that input's entry.
 */
export function withInputSource(
  mapping: StepMapping,
  inputs: string[],
  available: string[],
  target: string,
  source: string,
): StepMapping {
  const next: StepMapping = { ...mapping };
  if (source.trim() === '') delete next[target];
  else next[target] = source;

  const anyRenamed = Object.entries(next).some(([name, from]) => name !== from);
  if (!anyRenamed) return {};
  for (const input of inputs) {
    if (!(input in next) && input !== target && available.includes(input)) next[input] = input;
  }
  return next;
}

/** One result of a step, and the name the process keeps it under. */
export interface KeptOutput {
  /** The name in the step's answer. */
  output: string;
  /** The name it is kept as, or '' when it is not kept. */
  keptAs: string;
}

/**
 * The rows of a "what comes out" table: each known output, and what it is kept
 * as. With no mapping the engine keeps every output under its own name.
 */
export function keptOutputs(mapping: StepMapping, outputs: string[]): KeptOutput[] {
  const mapped = Object.keys(mapping).length > 0;
  return outputs.map((output) => {
    if (!mapped) return { output, keptAs: output };
    const kept = Object.entries(mapping).find(([, source]) => source === output);
    return { output, keptAs: kept ? kept[0] : '' };
  });
}

/**
 * The mapping those rows stand for. Every output kept under its own name is
 * what an empty mapping already means, so that is what is stored.
 */
export function outputMappingOf(rows: KeptOutput[]): StepMapping {
  if (rows.every((row) => row.keptAs === row.output)) return {};
  const mapping: StepMapping = {};
  for (const row of rows) {
    if (row.keptAs.trim() !== '') mapping[row.keptAs.trim()] = row.output;
  }
  return mapping;
}
