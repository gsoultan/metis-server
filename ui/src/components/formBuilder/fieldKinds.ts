import { AlignLeft, Calendar, Hash, Heading, List, ToggleLeft, Type, type LucideIcon } from 'lucide-react';

import type { FormField } from '../FormBuilder';

/** How each kind of field is named and drawn in the builder. */
export const FIELD_KINDS: ReadonlyArray<{ value: FormField['type']; label: string; icon: LucideIcon }> = [
  { value: 'text', label: 'Short text', icon: Type },
  { value: 'textarea', label: 'Long text', icon: AlignLeft },
  { value: 'number', label: 'Number', icon: Hash },
  { value: 'date', label: 'Date', icon: Calendar },
  { value: 'select', label: 'Dropdown', icon: List },
  { value: 'boolean', label: 'Yes or no', icon: ToggleLeft },
  { value: 'section', label: 'Section heading', icon: Heading },
];

export function kindOf(type: FormField['type']) {
  return FIELD_KINDS.find((kind) => kind.value === type) ?? FIELD_KINDS[0];
}

/** A name the builder made up for a new field, which a better one may replace. */
export function isPlaceholderName(name: string): boolean {
  return name.trim() === '' || /^field_[0-9a-f]{8}$/.test(name);
}
