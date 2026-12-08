/**
 * What data a process carries, at each step.
 *
 * A running process carries a single bag of variables: every step reads from it
 * and writes back to it. That model is written down in docs/data-flow.md, and
 * the commonest question about a process — "where does this value come from?" —
 * could only be answered by reading that page and tracing by hand.
 *
 * This computes the same thing from the diagram: for any step, what is in the
 * bag when it starts, what it puts in, and what is in the bag when it is done.
 * Nothing is executed; it reads the configuration each node already carries.
 */
import type { Edge, Node } from '@xyflow/react';

import type { BPMNEdgeData, BPMNNodeData } from '../types/bpmn';
import { asText } from '../types/bpmn';

/** One value in the bag, and where it came from. */
export interface Variable {
  name: string;
  /** The step that put it there, by name. */
  producedBy: string;
  /** The value the sample data gives it, when there is one. */
  sample?: unknown;
  /**
   * False when some path to this step does not produce it — a value set on one
   * branch of a gateway is not there if the other branch was taken, and reading
   * it is the commonest cause of "why is my variable empty".
   */
  always: boolean;
  /**
   * The values it is known to take: the choices of the form field that fills
   * it, or what the decision table's rules answer with. Offered wherever a
   * value is compared, so nobody has to remember how "approve" was spelled.
   */
  options?: string[];
  /**
   * True when the step that sets it can leave it empty: a decision table
   * that matches no rule answers with nothing.
   */
  mayBeEmpty?: boolean;
}

/** One result column of a decision table, and the values its rules give it. */
export interface DecisionOutputShape {
  name: string;
  values: string[];
}

/**
 * One condition column of a decision table that reads a value by name, and the
 * plain values its rules test that name for: `department`, checked for
 * "finance" and "operations". What a form field filling it can offer.
 */
export interface DecisionInputChoice {
  name: string;
  /** The column's heading in the table, such as "Department". */
  label: string;
  values: string[];
}

/** What a decision table takes and answers with, as far as the diagram needs. */
export interface DecisionShape {
  /** The table's name, as its list of decisions shows it. */
  name?: string;
  inputs: string[];
  outputs: DecisionOutputShape[];
  /** The inputs read by name, with the values the rules look for. */
  choices?: DecisionInputChoice[];
}

/**
 * What the diagram alone cannot say about the steps on it: a decision table
 * lives elsewhere, and what it answers with is in its own definition.
 */
export interface DataFlowKnowledge {
  /** By decision key. */
  decisions?: Record<string, DecisionShape>;
}

/** A value a step adds, before it is attributed to that step. */
interface Produced {
  name: string;
  options?: string[];
  mayBeEmpty?: boolean;
}

export interface NodeDataFlow {
  /** In the bag when this step starts. */
  before: Variable[];
  /** What this step puts in. */
  produces: Variable[];
  /** In the bag when this step is done. */
  after: Variable[];
}

/** The sample data an author put on the start event, if it parses. */
export function sampleDataOf(nodes: Node<BPMNNodeData>[]): Record<string, unknown> {
  for (const node of nodes) {
    if (node.type !== 'startEvent') continue;
    const raw = asText(node.data.sampleData);
    if (!raw.trim()) continue;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // An author half-way through typing is not an error worth reporting here;
      // the editor itself says whether the JSON is valid.
    }
  }
  return {};
}

/**
 * The names a step adds to the bag, read from how it is configured.
 *
 * Where a step's outputs cannot be known from the diagram — a decision table
 * lives elsewhere, an endpoint returns what it returns — the name is what the
 * author mapped it to, because that mapping is the part they control and the
 * part they will read later.
 */
function producedBy(node: Node<BPMNNodeData>, sample: Record<string, unknown>, knowledge: DataFlowKnowledge): Produced[] {
  const data = node.data;
  const named = (names: string[]): Produced[] => names.map((name) => ({ name }));

  switch (node.type) {
    case 'startEvent': {
      // What whoever starts the process is asked for, and anything else the
      // sample data shows it starting with. The inputs used to be left out, so
      // a process that declared them and gave no sample started, as far as
      // this could tell, with nothing.
      const asked = fieldsOf(data.start_form);
      const names = new Set(asked.map((field) => field.name));
      return [...asked, ...named(Object.keys(sample).filter((name) => !names.has(name)))];
    }

    case 'serviceTask': {
      // A connector step's output_mapping: the names its answer is stored under.
      const outputs = data.output_mapping ?? data.outputMapping;
      if (outputs && typeof outputs === 'object' && Object.keys(outputs).length > 0) {
        return named(Object.keys(outputs as Record<string, unknown>));
      }
      // output_<theirs> = <ours>: an HTTP step's.
      const mapped = Object.entries(data)
        .filter(([key]) => key.startsWith('output_') && key !== 'output_mapping')
        .map(([, value]) => asText(value))
        .filter(Boolean);
      if (mapped.length > 0) return named(mapped);
      // A database lookup's one answer variable.
      const result = asText(data.result_variable ?? data.resultVariable);
      return result ? named([result]) : [];
    }

    case 'businessRuleTask':
      return decisionProduces(data, knowledge);

    case 'scriptTask': {
      const result = asText(data.resultVariable);
      return result ? named([result]) : [];
    }

    case 'userTask':
    case 'manualTask':
      return formFields(data);

    case 'callActivity': {
      const mapping = data.out_mapping ?? data.outMapping;
      if (mapping && typeof mapping === 'object') {
        return named(Object.keys(mapping as Record<string, unknown>));
      }
      return [];
    }

    default:
      // A gateway reads and chooses; it never writes. Worth knowing, and worth
      // the panel being able to say so.
      return [];
  }
}

/**
 * What a step that asks a decision table adds.
 *
 * With no output mapping the engine keeps every result column under its own
 * name, so that is what is listed. This used to say such a step added nothing,
 * while the engine added the table's whole answer. With a mapping, only the
 * names it keeps. Either way a table can match no rule, and then each of these
 * is empty.
 */
function decisionProduces(data: BPMNNodeData, knowledge: DataFlowKnowledge): Produced[] {
  const shape = knowledge.decisions?.[asText(data.decision_key ?? data.decisionKey)];
  const valuesOf = (output: string) => shape?.outputs.find((candidate) => candidate.name === output)?.values;
  const mapping = data.output_mapping ?? data.outputMapping;

  if (mapping && typeof mapping === 'object' && Object.keys(mapping).length > 0) {
    return Object.entries(mapping as Record<string, unknown>).map(([name, source]) => {
      const options = valuesOf(asText(source));
      return { name, mayBeEmpty: true, ...(options && options.length > 0 ? { options } : {}) };
    });
  }
  return (shape?.outputs ?? []).map((output) => ({
    name: output.name,
    mayBeEmpty: true,
    ...(output.values.length > 0 ? { options: output.values } : {}),
  }));
}

/** The fields a form asks a person to fill in, which become variables. */
function formFields(data: BPMNNodeData): Produced[] {
  return fieldsOf(data.formDefinition);
}

/** The fields of a form as it is stored: a list, or a list under "fields". */
function fieldsOf(raw: unknown): Produced[] {
  const parsed = typeof raw === 'string' ? safeParse(raw) : raw;
  const fields = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { fields?: unknown }).fields)
      ? (parsed as { fields: unknown[] }).fields
      : [];
  const out: Produced[] = [];
  for (const field of fields) {
    if (!field || typeof field !== 'object') continue;
    const { id, type, options } = field as { id?: unknown; type?: unknown; options?: unknown };
    const name = asText(id);
    if (!name || type === 'section') continue;
    const choices = Array.isArray(options)
      ? options.map((option) => asText((option as { value?: unknown } | null)?.value)).filter(Boolean)
      : type === 'boolean'
        ? ['true', 'false']
        : [];
    out.push(choices.length > 0 ? { name, options: choices } : { name });
  }
  return out;
}

function safeParse(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/**
 * Walk the diagram and work out the bag at every step.
 *
 * Follows the arrows from each start event. A step is only computed once
 * everything leading to it has been, so what it sees is the whole of what came
 * before rather than whichever path was walked first. A cycle — a retry loop is
 * an ordinary way to draw one — is cut rather than followed forever.
 */
export function computeDataFlow(
  nodes: Node<BPMNNodeData>[],
  edges: Edge<BPMNEdgeData>[],
  knowledge: DataFlowKnowledge = {},
): Map<string, NodeDataFlow> {
  const sample = sampleDataOf(nodes);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const outgoing = new Map<string, string[]>();
  const incoming = new Map<string, string[]>();

  for (const edge of edges) {
    outgoing.set(edge.source, [...(outgoing.get(edge.source) ?? []), edge.target]);
    incoming.set(edge.target, [...(incoming.get(edge.target) ?? []), edge.source]);
  }

  const flow = new Map<string, NodeDataFlow>();
  const done = new Set<string>();

  const starts = nodes.filter((node) => (incoming.get(node.id) ?? []).length === 0);
  const queue = starts.map((node) => node.id);
  let guard = nodes.length * nodes.length + 16; // a cycle must not spin forever

  while (queue.length > 0 && guard-- > 0) {
    const id = queue.shift();
    if (!id) continue;
    const node = byId.get(id);
    if (!node) continue;

    const sources = incoming.get(id) ?? [];
    const ready = sources.every((source) => done.has(source) || !byId.has(source));
    if (!ready && sources.some((source) => !done.has(source))) {
      // Come back to it once the rest of what leads here has been worked out,
      // unless nothing ever will — a loop back to an earlier step.
      if (queue.length > 0) {
        queue.push(id);
        continue;
      }
    }

    const before = mergeIncoming(sources, flow, byId);
    const produces = producedBy(node, sample, knowledge).map((produced) => ({
      ...produced,
      producedBy: asText(node.data.label, node.id),
      sample: sample[produced.name],
      always: true,
    }));

    flow.set(id, { before, produces, after: mergeVariables([before, produces]) });
    done.add(id);

    for (const next of outgoing.get(id) ?? []) {
      if (!done.has(next)) queue.push(next);
    }
  }

  return flow;
}

/**
 * What is in the bag when several paths lead to the same step.
 *
 * A value set on only one branch is included but marked: it may not be there,
 * which is exactly what someone reading it needs to know.
 */
function mergeIncoming(
  sources: string[],
  flow: Map<string, NodeDataFlow>,
  byId: Map<string, Node<BPMNNodeData>>,
): Variable[] {
  const known = sources.filter((source) => byId.has(source)).map((source) => flow.get(source)?.after ?? []);
  if (known.length === 0) return [];

  const merged = mergeVariables(known);
  if (known.length === 1) return merged;

  return merged.map((variable) => ({
    ...variable,
    always: known.every((path) => path.some((candidate) => candidate.name === variable.name)),
  }));
}

/** Combine several bags, keeping the first mention of each name. */
function mergeVariables(groups: Variable[][]): Variable[] {
  const out = new Map<string, Variable>();
  for (const group of groups) {
    for (const variable of group) {
      const existing = out.get(variable.name);
      if (!existing) {
        out.set(variable.name, variable);
        continue;
      }
      // Mentioned by more than one path: it is only certain if every mention is.
      out.set(variable.name, { ...existing, always: existing.always && variable.always });
    }
  }
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * What is in the bag where a path leaves its source: what a condition written
 * on that path can read.
 */
export function variablesOnEdge(
  flow: Map<string, NodeDataFlow>,
  edge: Pick<Edge, 'source'> | null | undefined,
): Variable[] {
  return edge ? flow.get(edge.source)?.after ?? [] : [];
}
