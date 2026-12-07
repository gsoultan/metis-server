/**
 * A field a decision table reads offers the table's values, so a request
 * carries text the table can route.
 */
import { describe, expect, it } from 'bun:test';
import { QueryClient } from '@tanstack/react-query';

import { visibleText } from '../../testing/markup';
import { renderMarkup } from '../../testing/renderMarkup';
import type { FormField } from '../FormBuilder';
import { AvailableDataContext } from '../properties/AvailableData';
import { TableHint } from './TableHint';

const decisions = {
  chain: {
    name: 'Approval chain',
    inputs: ['department'],
    outputs: [],
    choices: [{ name: 'department', label: 'Department', values: ['finance', 'operations'] }],
  },
};

const hint = (field: FormField) =>
  visibleText(
    renderMarkup(
      <AvailableDataContext.Provider value={{ variables: [], decisions }}>
        <TableHint field={field} onUpdate={() => undefined} />
      </AvailableDataContext.Provider>,
      new QueryClient(),
    ),
  );

describe('a field a decision table reads', () => {
  it('names the table and what it looks for', () => {
    const text = hint({ id: 'department', label: 'Department', type: 'text' });
    expect(text).toContain('Approval chain');
    expect(text).toContain('finance');
    expect(text).toContain('Make it a dropdown of these');
  });

  it('says when a dropdown offers exactly the table’s values', () => {
    const text = hint({
      id: 'department',
      label: 'Department',
      type: 'select',
      options: [{ value: 'operations', label: 'Ops' }, { value: 'finance', label: 'Finance' }],
    });
    expect(text).toContain('The choices match the table.');
  });

  it('says what a dropdown leaves out and what the table cannot route', () => {
    const text = hint({ id: 'department', label: 'Department', type: 'select', options: [{ value: 'hr', label: 'HR' }, { value: 'finance', label: 'Finance' }] });
    expect(text).toContain('Not offered yet: operations.');
    expect(text).toContain('The table has no line for: hr.');
  });

  it('says nothing for a field no table reads', () => {
    expect(hint({ id: 'amount', label: 'Amount', type: 'number' }).trim()).toBe('');
  });
});
