import { Alert, Button, Group, Select, Stack, Text, TextInput } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { defaultStringifySearch } from '@tanstack/react-router';
import { ExternalLink, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import {
  NEW_DECISION,
  decisionOptions,
  decisionToOpen,
  decisionVersionOptions,
  newDecisionKey,
  type DecisionToOpen,
} from '../../domain/decisionPicker';
import { useDecisionSummaries, useDecisionVersions } from '../../hooks/useDecisions';
import type { BPMNNodeData } from '../../types/bpmn';
import { PropertySection } from './PropertySection';

interface DecisionToApplyProps {
  /** The key the step names, or '' for none. */
  chosen: string;
  /** The version the step names; 0 is whichever is live when it runs. */
  version: number;
  onUpdate: (updates: Partial<BPMNNodeData>) => void;
}

/** The decision editor's address for a decision, stored or new. */
function editorHref(target: DecisionToOpen): string {
  return `/decision-editor${defaultStringifySearch(target)}`;
}

/**
 * Which decision table a step asks, and a way to it.
 *
 * The table is where the rules are, so a person looking at the step wants to
 * read or change them, or to write a table that does not exist yet. Both open
 * the decision editor in a new tab: the process stays as it is in this one,
 * unsaved changes and all, and nothing here has to be saved first. Coming back
 * to this tab reads the decisions again, so a table saved there shows here
 * with its inputs and answers.
 */
export function DecisionToApply({ chosen, version, onUpdate }: DecisionToApplyProps) {
  const queryClient = useQueryClient();
  // Every decision of the project, once each: the picker was filled from the
  // first page of the list — 25 rows, a row per version — so a decision saved
  // twice was offered twice, which the Select refuses, and a decision past the
  // first 25 rows could not be chosen.
  const { data: listed } = useDecisionSummaries();
  const { data: versions } = useDecisionVersions(chosen || null);
  const summaries = listed?.items ?? [];
  const options = decisionOptions(summaries, chosen);
  const saved = !chosen || summaries.some((summary) => summary.key === chosen);

  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');

  // Set once the editor has been opened from here, so returning to this tab
  // reads the decisions again rather than waiting out their stale time. Only
  // then: every other focus of the designer would be a needless request.
  const openedEditor = useRef(false);
  useEffect(() => {
    const refresh = () => {
      if (!openedEditor.current) return;
      openedEditor.current = false;
      void queryClient.invalidateQueries({ queryKey: ['decisions'] });
    };
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [queryClient]);

  const open = (target: DecisionToOpen) => {
    openedEditor.current = true;
    window.open(editorHref(target), '_blank', 'noopener');
  };

  const create = () => {
    const name = newName.trim();
    if (!name) return;
    const key = newDecisionKey(name, summaries.map((summary) => summary.key));
    onUpdate({ decision_key: key, decision_version: 0 });
    setCreating(false);
    setNewName('');
    open({ name, key });
  };

  const target = chosen ? decisionToOpen(chosen, version, summaries, versions ?? []) : null;

  return (
    <PropertySection title="The decision to apply" hint="The decision table this step asks. Its answers are added to the process.">
      <Select
        label="Decision table"
        placeholder={summaries.length ? 'Choose a decision' : 'No decisions yet: make a new one'}
        data={[...options, { value: NEW_DECISION, label: '+ New decision table…' }]}
        value={creating ? NEW_DECISION : chosen || null}
        onChange={(value) => {
          if (value === NEW_DECISION) {
            setCreating(true);
            return;
          }
          setCreating(false);
          // A version belongs to the decision it was picked for.
          onUpdate({ decision_key: value, decision_version: 0 });
        }}
        searchable
        clearable={!creating}
      />

      {creating && (
        <Stack gap="xs">
          <TextInput
            label="Name of the new decision table"
            placeholder="e.g. Approval limit"
            value={newName}
            onChange={(event) => setNewName(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') create();
            }}
            data-autofocus
            autoFocus
          />
          <Group gap="xs">
            <Button size="xs" leftSection={<Plus size={14} />} onClick={create} disabled={!newName.trim()}>
              Create and open
            </Button>
            <Button size="xs" variant="subtle" color="gray" onClick={() => setCreating(false)}>
              Cancel
            </Button>
          </Group>
          <Text size="xs" c="dimmed">
            The table opens in a new tab and this step is set to ask it. Save it there, then come back here.
          </Text>
        </Stack>
      )}

      {!creating && chosen && (
        <Select
          label="Which version"
          data={decisionVersionOptions(versions ?? [], version)}
          value={String(version)}
          onChange={(value) => onUpdate({ decision_version: Number(value) || 0 })}
          allowDeselect={false}
          disabled={!saved}
        />
      )}

      {!creating && target && (
        <Group gap="xs">
          <Button
            size="xs"
            variant="light"
            leftSection={<ExternalLink size={14} />}
            onClick={() => open(target)}
            aria-label={saved ? 'Open the decision table in a new tab' : 'Finish the decision table in a new tab'}
          >
            {saved ? 'Open decision' : 'Finish decision'}
          </Button>
          <Text size="xs" c="dimmed">
            Opens in a new tab; this process stays as it is.
          </Text>
        </Group>
      )}

      {!creating && chosen && !saved && listed && (
        <Alert variant="light" color="orange" p="xs">
          <Text size="xs">
            No decision table called <b>{chosen}</b> is saved yet, so this step has nothing to ask. Finish it and save
            it, and its inputs and answers show here.
          </Text>
        </Alert>
      )}

      {listed?.truncated && (
        <Text size="xs" c="dimmed">
          This project has {listed.total} decisions; the list holds the first {listed.items.length}, in order of key.
        </Text>
      )}

      {!chosen && !creating && (
        <Alert variant="light" color="orange" p="xs">
          <Text size="xs">Without a decision this step does nothing and the process carries straight on.</Text>
        </Alert>
      )}
    </PropertySection>
  );
}
