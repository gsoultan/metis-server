import { describe, expect, it } from 'bun:test';

import {
  changedValues,
  conditionProblem,
  describeMatch,
  fieldProblem,
  keyFromLabel,
  opsFor,
  optionsFromText,
  peopleMatchOf,
  withOp,
  type PersonField,
} from './personFields';
import { guessMapping, mappingForRequest, usesMetisNames } from './peopleImportCheck';
import { nobodyNamedIssue } from './processValidation';

const department: PersonField = { key: 'department', label: 'Department', kind: 'text' };
const grade: PersonField = {
  key: 'grade',
  label: 'Grade',
  kind: 'choice',
  options: ['Staff', 'Supervisor', 'Manager'],
};
const teamHead: PersonField = { key: 'team_head', label: 'Team head', kind: 'yes_no' };
const fields = [department, grade, teamHead];

describe('defining a field', () => {
  it('makes a key from the name', () => {
    expect(keyFromLabel('Cost centre')).toBe('cost_centre');
    expect(keyFromLabel('  2nd Location ')).toBe('nd_location');
  });

  it('reads choices one per line, without blanks or repeats', () => {
    expect(optionsFromText('Staff\n\n supervisor \nStaff\nSupervisor')).toEqual(['Staff', 'supervisor']);
  });

  it('refuses a key a process could not use, and a choice with no choices', () => {
    expect(fieldProblem({ key: 'Department', label: 'Department', kind: 'text' })).toContain('lowercase');
    expect(fieldProblem({ key: 'grade', label: 'Grade', kind: 'choice', options: [] })).toContain('option');
    expect(fieldProblem(grade)).toBeNull();
  });
});

describe('a rule for who gets a step', () => {
  it('offers only the tests a field can make', () => {
    expect(opsFor('choice')).toContain('at_least');
    expect(opsFor('text')).not.toContain('at_least');
    expect(opsFor('yes_no')).toEqual(['is_yes', 'is_no', 'same_as_starter', 'same_as_person']);
  });

  it('keeps the value when a test changes to one that reads it', () => {
    expect(withOp({ field: 'grade', op: 'is', value: 'Manager' }, 'one_of')).toEqual({
      field: 'grade',
      op: 'one_of',
      values: ['Manager'],
    });
    expect(withOp({ field: 'grade', op: 'is', value: 'Manager' }, 'same_as_starter')).toEqual({
      field: 'grade',
      op: 'same_as_starter',
    });
  });

  it('says what is missing before the engine refuses it', () => {
    expect(conditionProblem({ field: 'grade', op: 'at_least' }, fields)).toBe('Choose a value.');
    expect(conditionProblem({ field: 'location', op: 'is', value: 'x' }, fields)).toContain('no longer defined');
    expect(conditionProblem({ field: 'department', op: 'at_least', value: 'x' }, fields)).toContain('does not fit');
    expect(conditionProblem({ field: 'department', op: 'same_as_person', variable: 'requested for' }, fields))
      .toContain('process value');
    expect(conditionProblem({ field: 'team_head', op: 'is_yes' }, fields)).toBeNull();
  });

  it('reads as a sentence', () => {
    const match = {
      where: [
        { field: 'department', op: 'same_as_starter' as const },
        { field: 'grade', op: 'at_least' as const, value: 'Supervisor' },
      ],
    };
    expect(describeMatch(match, fields)).toBe("Department is the starter's, and Grade is at least Supervisor");
  });

  it('is read from a step whether it came as an object or as text', () => {
    expect(peopleMatchOf({ where: [{ field: 'grade', op: 'is', value: 'Staff' }] })?.where).toHaveLength(1);
    expect(peopleMatchOf('{"where":[],"include_starter":true}')?.include_starter).toBe(true);
    expect(peopleMatchOf(undefined)).toBeUndefined();
    expect(peopleMatchOf('not json')).toBeUndefined();
  });
});

describe('importing person fields', () => {
  it('guesses a field from a column with its key or its name', () => {
    expect(guessMapping(['login', 'Department', 'GRADE'], fields)).toEqual({
      username: 'login',
      'field.department': 'Department',
      'field.grade': 'GRADE',
    });
  });

  it('always sends a person field, even under its own name, since only a mapped one is read', () => {
    const mapping = { 'field.department': 'field.department', 'field.grade': '' };
    expect(mappingForRequest(mapping)).toEqual({ 'field.department': 'field.department' });
    expect(usesMetisNames(mapping)).toBe(false);
  });
});

describe('a step offered to the people who match', () => {
  it('names somebody once its rule has a condition, on a user step only', () => {
    const rule = { where: [{ field: 'grade', op: 'is', value: 'Manager' }] };
    expect(nobodyNamedIssue({ id: 'a', type: 'userTask', data: { people_match: rule } })).toBeUndefined();
    expect(nobodyNamedIssue({ id: 'a', type: 'userTask', data: { people_match: { where: [] } } })).toBeDefined();
    expect(nobodyNamedIssue({ id: 'a', type: 'manualTask', data: { people_match: rule } })).toBeDefined();
  });
});

describe("saving a person's details", () => {
  it('sends only what changed, with an emptied value cleared', () => {
    expect(changedValues({ department: 'Finance', grade: 'Staff' }, { department: 'Finance', grade: '', location: ' Jakarta ' }))
      .toEqual({ grade: '', location: 'Jakarta' });
  });
});
