import { describe, expect, it } from 'bun:test';

import type { ApiDecision } from '../services/types';
import { shapeOfDecision } from './decisionShape';

const table: ApiDecision = {
  id: 'd1', key: 'route', name: 'Route', version: 3, hit_policy: 'FIRST',
  inputs: [
    { id: 'i1', label: 'Role', expression: 'submitterRole', type: 'string' },
    { id: 'i2', label: 'Total', expression: 'price * quantity', type: 'number' },
  ],
  outputs: [
    { id: 'o1', label: 'First approver', name: 'firstApprover', type: 'string' },
    { id: 'o2', label: 'Limit', name: 'limit', type: 'number' },
  ],
  rules: [
    { id: 'r1', inputs: ['"staff"', '-'], outputs: ['operating_manager', 1000] },
    { id: 'r2', inputs: ['"manager"', '-'], outputs: ['"unit_head"', 'amount * 2'] },
    { id: 'r3', inputs: ['-', '-'], outputs: ['operating_manager', 1000] },
  ],
};

describe('what a decision table takes and answers with', () => {
  it('lists the inputs that are a name, which a mapping can fill', () => {
    expect(shapeOfDecision(table).inputs).toEqual(['submitterRole']);
  });

  it('lists each result column with the values its rules give, once each', () => {
    expect(shapeOfDecision(table).outputs).toEqual([
      { name: 'firstApprover', values: ['operating_manager', 'unit_head'] },
      { name: 'limit', values: ['1000'] },
    ]);
  });

  it('reads a table with nothing in it', () => {
    expect(shapeOfDecision({ id: 'd', key: 'k', name: 'n', version: 1, hit_policy: 'FIRST' })).toEqual({ name: 'n', inputs: [], outputs: [], choices: [] });
  });

  it('lists the text each named input is tested for, which a form can offer as choices', () => {
    const routing: ApiDecision = {
      id: 'd2', key: 'chain', name: 'Approval chain', version: 1, hit_policy: 'RULE ORDER',
      inputs: [
        { id: 'a', label: 'Department', expression: 'department', type: 'string' },
        { id: 'b', label: 'Grade', expression: 'grade', type: 'string' },
        { id: 'c', label: 'Total', expression: 'price * quantity', type: 'number' },
        { id: 'd', label: 'Amount', expression: 'amount', type: 'number' },
      ],
      outputs: [{ id: 'o', label: 'Team', name: 'team', type: 'string' }],
      rules: [
        { id: 'r1', inputs: ['"finance"', '"staff","spv"', '-', '> 1000'], outputs: ['a'] },
        { id: 'r2', inputs: ['"operations"', 'not("manager")', '"x"', '-'], outputs: ['b'] },
        { id: 'r3', inputs: ['"finance"', 'starts with("s")', '-', '-'], outputs: ['c'] },
      ],
    };
    expect(shapeOfDecision(routing).choices).toEqual([
      { name: 'department', label: 'Department', values: ['finance', 'operations'] },
      { name: 'grade', label: 'Grade', values: ['staff', 'spv', 'manager'] },
    ]);
  });
});
