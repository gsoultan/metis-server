import { createContext, useContext } from 'react';

import type { DecisionShape, Variable } from '../../domain/dataFlow';

/**
 * What the step or path being edited can read, and what is known about the
 * decision tables the diagram asks.
 *
 * Provided by the property panel, which already works this out for its "Data"
 * section. The fields that name a value read it from here, so each offers what
 * is really there at that point of the process instead of asking for a name to
 * be typed from memory.
 */
export interface AvailableData {
  variables: Variable[];
  decisions: Record<string, DecisionShape>;
}

const NOTHING: AvailableData = { variables: [], decisions: {} };

export const AvailableDataContext = createContext<AvailableData>(NOTHING);

export function useAvailableData(): AvailableData {
  return useContext(AvailableDataContext);
}
