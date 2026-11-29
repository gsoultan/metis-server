import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Node } from '@xyflow/react';

import type { DataFlowKnowledge, DecisionShape } from '../domain/dataFlow';
import { shapeOfDecision } from '../domain/decisionShape';
import { processService } from '../services/api';
import { AUTHORED_STALE_TIME } from '../services/queryDefaults';
import type { ApiDecision } from '../services/types';
import type { BPMNNodeData } from '../types/bpmn';
import { asText } from '../types/bpmn';
import { useDecisionSummaries } from './useDecisions';

/**
 * What the decision tables a diagram asks take and answer with.
 *
 * A step that asks a table adds the table's results to the process, and which
 * results those are is in the table, not on the diagram. This reads each table
 * the diagram names, once, so the designer can list what such a step adds and
 * offer the values it can answer with.
 */
export function useDecisionShapes(nodes: Node<BPMNNodeData>[]): DataFlowKnowledge {
  const { data: listed } = useDecisionSummaries();

  const wanted = useMemo(() => {
    const keys = new Set<string>();
    for (const node of nodes) {
      if (node.type !== 'businessRuleTask') continue;
      const key = asText(node.data.decision_key ?? node.data.decisionKey);
      if (key) keys.add(key);
    }
    const ids: Array<{ key: string; id: string }> = [];
    for (const summary of listed?.items ?? []) {
      if (keys.has(summary.key)) ids.push({ key: summary.key, id: summary.id });
    }
    return ids;
  }, [nodes, listed]);

  // One query for all of them, read side by side. A query per table would
  // need the library's multi-query observer, which would then ship with the
  // first paint for the sake of the designer.
  const ids = wanted.map(({ id }) => id);
  const { data: loaded } = useQuery({
    staleTime: AUTHORED_STALE_TIME,
    // Under 'decisions', so saving or deleting a decision refreshes it.
    queryKey: ['decisions', 'shapes', ids],
    queryFn: ({ signal }) => Promise.all(ids.map((id) => processService.getDecision(id, signal))),
    enabled: ids.length > 0,
  });

  return useMemo(() => {
    const decisions: Record<string, DecisionShape> = {};
    wanted.forEach(({ key }, index) => {
      const decision: ApiDecision | undefined = loaded?.[index]?.decision;
      if (decision) decisions[key] = shapeOfDecision(decision);
    });
    return { decisions };
  }, [wanted, loaded]);
}
