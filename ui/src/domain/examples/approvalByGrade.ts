/**
 * Worked example: who approves depends on the department, location and grade
 * of the person who asked.
 *
 *   Finance, Jakarta, staff      → SPV Jakarta → manager Jakarta → head of finance
 *   Finance, Surabaya, SPV       → manager Surabaya → head of finance
 *   Operations, any place, staff → SPV → manager → head of operations
 *   Anyone the table has no line for (HR here) → ends "No approval rule"
 *
 * One table returns the whole chain as a list, one team per matching line,
 * in the table's order. One Approve step then repeats over that list, one
 * team after another, and stops early when anyone sends it back or rejects
 * it. A new location, or a grade that skips a level, is a line in the table:
 * the process does not change.
 */
import { choice, form, path, step, type ExampleDecision } from './build';
import type { CreateDefinitionPayload } from '../../services/types';

export const GRADE_PROCESS_KEY = 'example-approval-by-grade';
export const GRADE_CHAIN_DECISION_KEY = 'example-approval-chain';

/** The teams the table names, in the order a request can reach them. */
export const GRADE_TEAMS: ReadonlyArray<{ name: string; description: string }> = [
  { name: 'spv-finance-jakarta', description: 'Finance supervisors in Jakarta (example)' },
  { name: 'spv-finance-surabaya', description: 'Finance supervisors in Surabaya (example)' },
  { name: 'mgr-finance-jakarta', description: 'Finance manager in Jakarta (example)' },
  { name: 'mgr-finance-surabaya', description: 'Finance manager in Surabaya (example)' },
  { name: 'head-finance', description: 'Head of finance, every location (example)' },
  { name: 'spv-operations', description: 'Operations supervisors, every location (example)' },
  { name: 'mgr-operations', description: 'Operations manager, every location (example)' },
  { name: 'head-operations', description: 'Head of operations, every location (example)' },
];

const DEPARTMENTS = [
  ['finance', 'Finance'],
  ['operations', 'Operations'],
  ['hr', 'HR (no approval rule, to see what happens)'],
] as const;

const LOCATIONS = [
  ['jakarta', 'Jakarta'],
  ['surabaya', 'Surabaya'],
  ['bali', 'Bali'],
] as const;

const GRADES = [
  ['staff', 'Staff'],
  ['spv', 'Supervisor'],
  ['manager', 'Manager'],
] as const;

export const approvalChainDecision: ExampleDecision = {
  key: GRADE_CHAIN_DECISION_KEY,
  name: 'Example: approval chain by department, location and grade',
  // Every matching line, in table order: the lines are the levels and their
  // order is the order they approve in.
  hit_policy: 'RULE ORDER',
  inputs: [
    { id: 'in_dept', label: 'Department', expression: 'department', type: 'string' },
    { id: 'in_loc', label: 'Location', expression: 'location', type: 'string' },
    { id: 'in_grade', label: 'Grade', expression: 'grade', type: 'string' },
  ],
  outputs: [{ id: 'out_team', label: 'Approving team', name: 'approverGroups', type: 'string' }],
  rules: [
    {
      id: 'fin-jkt-spv',
      description: 'Finance, Jakarta: staff are approved by a Jakarta supervisor first',
      inputs: ['"finance"', '"jakarta"', '"staff"'],
      outputs: ['spv-finance-jakarta'],
    },
    {
      id: 'fin-sby-spv',
      description: 'Finance, Surabaya: staff are approved by a Surabaya supervisor first',
      inputs: ['"finance"', '"surabaya"', '"staff"'],
      outputs: ['spv-finance-surabaya'],
    },
    {
      id: 'fin-jkt-mgr',
      description: 'Finance, Jakarta: staff and supervisors then go to the Jakarta manager',
      inputs: ['"finance"', '"jakarta"', '"staff","spv"'],
      outputs: ['mgr-finance-jakarta'],
    },
    {
      id: 'fin-sby-mgr',
      description: 'Finance, Surabaya: staff and supervisors then go to the Surabaya manager',
      inputs: ['"finance"', '"surabaya"', '"staff","spv"'],
      outputs: ['mgr-finance-surabaya'],
    },
    {
      id: 'fin-head',
      description: 'Finance, any location: everyone ends with the head of finance',
      inputs: ['"finance"', '-', '-'],
      outputs: ['head-finance'],
    },
    {
      id: 'ops-spv',
      description: 'Operations, any location: staff go to an operations supervisor first',
      inputs: ['"operations"', '-', '"staff"'],
      outputs: ['spv-operations'],
    },
    {
      id: 'ops-mgr',
      description: 'Operations, any location: everyone below manager then goes to the operations manager',
      inputs: ['"operations"', '-', 'not("manager")'],
      outputs: ['mgr-operations'],
    },
    {
      id: 'ops-head',
      description: 'Operations: everyone ends with the head of operations',
      inputs: ['"operations"', '-', '-'],
      outputs: ['head-operations'],
    },
  ],
  tests: [
    {
      id: 'finance-jakarta-staff',
      name: 'Finance staff in Jakarta go through three levels',
      inputs: { department: 'finance', location: 'jakarta', grade: 'staff' },
      expected: { approverGroups: ['spv-finance-jakarta', 'mgr-finance-jakarta', 'head-finance'] },
    },
    {
      id: 'finance-surabaya-spv',
      name: 'A finance supervisor in Surabaya skips the supervisor level',
      inputs: { department: 'finance', location: 'surabaya', grade: 'spv' },
      expected: { approverGroups: ['mgr-finance-surabaya', 'head-finance'] },
    },
    {
      id: 'operations-manager',
      name: 'An operations manager only needs the head of operations',
      inputs: { department: 'operations', location: 'bali', grade: 'manager' },
      expected: { approverGroups: ['head-operations'] },
    },
  ],
};

const APPROVER_FORM = form([
  choice('approval', 'Your decision', [
    ['approve', 'Approve'],
    ['revise', 'Send back for revision'],
    ['reject', 'Reject'],
  ]),
  { id: 'approverNote', label: 'Note for the person who asked', type: 'textarea' },
]);

/** True when the table found nobody to ask: no line matched, so it wrote nothing. */
const NOBODY_TO_ASK = 'approverGroups = null or count(approverGroups) = 0';

export const approvalByGradeProcess: CreateDefinitionPayload = {
  key: GRADE_PROCESS_KEY,
  name: 'Example: approval by department, location and grade',
  nodes: [
    step(
      'start',
      'Request submitted',
      'startEvent',
      { x: 40, y: 300 },
      {
        documentation:
          'The person asking fills this in. Department, location and grade are what the table reads. ' +
          'submittedBy is who a revision comes back to.',
        properties: {
          start_form: form([
            {
              id: 'submittedBy',
              label: 'Your username',
              type: 'text',
              required: true,
              description: 'A request sent back for revision comes back to this person.',
            },
            choice('department', 'Your department', DEPARTMENTS),
            choice('location', 'Your location', LOCATIONS),
            choice('grade', 'Your grade', GRADES),
            { id: 'item', label: 'What is being bought', type: 'text', required: true },
            { id: 'amount', label: 'Amount (USD)', type: 'number', required: true },
          ]),
        },
      },
    ),
    step(
      'decide-chain',
      'Decide who approves',
      'businessRuleTask',
      { x: 180, y: 280 },
      {
        documentation:
          'Asks the table "Example: approval chain by department, location and grade". It writes ' +
          'approverGroups: every team that must approve, in order. Finance staff in Jakarta get ' +
          'spv-finance-jakarta, mgr-finance-jakarta, head-finance.',
        properties: { decision_key: GRADE_CHAIN_DECISION_KEY },
      },
    ),
    step(
      'anyone',
      'Anybody to ask?',
      'exclusiveGateway',
      { x: 400, y: 300 },
      { documentation: 'When no line of the table matched, there is nobody to ask, and the request ends here.' },
    ),
    {
      ...step(
        'approve',
        'Approve',
        'userTask',
        { x: 540, y: 280 },
        {
          documentation:
            'Runs once for each team in approverGroups, one after another. Each run is offered to that team only. ' +
            'A send back or a reject stops it, and later levels are never asked.',
          candidateGroups: ['${approverGroup}'],
          properties: { form_definition: APPROVER_FORM },
        },
      ),
      multi_instance_type: 'sequential',
      collection: 'approverGroups',
      element_variable: 'approverGroup',
      completion_condition: 'approval != "approve"',
    },
    step('decided', 'Outcome', 'exclusiveGateway', { x: 780, y: 300 }),
    step(
      'revise',
      'Revise the request',
      'userTask',
      { x: 760, y: 500 },
      {
        documentation:
          'Your request was sent back to you because you submitted it. Correct it and resubmit, or withdraw it. ' +
          'A resubmitted request is routed again from the start of the chain.',
        assignee: '${submittedBy}',
        properties: {
          form_definition: form([
            choice('revision', 'What next?', [
              ['resubmit', 'Resubmit'],
              ['withdraw', 'Withdraw the request'],
            ]),
            { id: 'item', label: 'What is being bought', type: 'text' },
            { id: 'amount', label: 'Amount (USD)', type: 'number' },
          ]),
        },
      },
    ),
    step('revised', 'Resubmitted?', 'exclusiveGateway', { x: 400, y: 520 }),
    step('approved', 'Approved', 'endEvent', { x: 960, y: 310 }),
    step('rejected', 'Rejected', 'endEvent', { x: 960, y: 150 }),
    step('withdrawn', 'Withdrawn', 'endEvent', { x: 400, y: 660 }),
    step('no-rule', 'No approval rule for this person', 'endEvent', { x: 400, y: 120 }),
  ],
  flows: [
    path('f-start', 'start', 'decide-chain'),
    path('f-chain', 'decide-chain', 'anyone'),
    path('f-some', 'anyone', 'approve', 'count(approverGroups) > 0'),
    path('f-nobody', 'anyone', 'no-rule', NOBODY_TO_ASK),
    path('f-approve', 'approve', 'decided'),
    path('f-ok', 'decided', 'approved', 'approval = "approve"'),
    path('f-back', 'decided', 'revise', 'approval = "revise"'),
    path('f-no', 'decided', 'rejected', 'approval = "reject"'),
    path('f-revise', 'revise', 'revised'),
    path('f-again', 'revised', 'decide-chain', 'revision = "resubmit"'),
    path('f-stop', 'revised', 'withdrawn', 'revision = "withdraw"'),
  ],
};
