import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Group,
  Menu,
  SegmentedControl,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
} from '@mantine/core';
import { ArrowLeft, Check, Download, FileUp, MoreHorizontal, Network, Rocket, Save } from 'lucide-react';

import type { ValidationIssue } from '../../domain/processValidation';
import { IssuesButton } from './IssuesButton';
import classes from './DesignerHeader.module.css';

import { canSaveNow, saveStatus, type SaveState } from '../../domain/draftSaving';

// The keys that save, written the way this computer labels them: the shortcut
// is registered as mod+S, which is Command on a Mac and Control elsewhere.
const SAVE_SHORTCUT =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
    ? '⌘S'
    : 'Ctrl+S';

interface DesignerHeaderProps {
  processName: string;
  onNameChange: (name: string) => void;
  processKey: string;
  /** Where the canvas stands with the server: saved, saving, not saved. */
  saveState: SaveState;
  /** Saves the draft now rather than when the canvas sits still. */
  onSaveDraft: () => void;
  /** The version this canvas was opened from, or null for a process never deployed. */
  deployedVersion: number | null;
  simulating: boolean;
  onModeChange: (mode: 'design' | 'simulate') => void;
  /** Whether the canvas shows who does what, one lane for each party. */
  lanes: boolean;
  onLanesChange: (lanes: boolean) => void;
  issues: ValidationIssue[];
  onSelectIssue: (id: string) => void;
  onBack: () => void;
  onImport: () => void;
  onExport: () => void;
  importing: boolean;
  exporting: boolean;
  onDeploy: () => void;
  deploying: boolean;
  /** Why Deploy is unavailable, or null when it is. */
  deployBlockedBy: string | null;
  /** Two cards floating over the canvas, rather than a bar above it. */
  floating?: boolean;
}

/**
 * The designer's one bar: what this process is, and what can be done to it.
 *
 * The name used to be edited in a box floating over the canvas while the same
 * name sat, read-only, as the page title above it — two places for one thing,
 * and the box covered the diagram. It is edited where it is read now. Import
 * and Export, which are done once in a while, moved into a menu so the bar
 * leads with the things done every time: switch mode, check, deploy.
 */
const STATUS_COLOR = { quiet: 'dimmed', warning: 'orange.7', error: 'red.7' } as const;

export function DesignerHeader({
  processName,
  onNameChange,
  processKey,
  saveState,
  onSaveDraft,
  deployedVersion,
  simulating,
  onModeChange,
  lanes,
  onLanesChange,
  issues,
  onSelectIssue,
  onBack,
  onImport,
  onExport,
  importing,
  exporting,
  onDeploy,
  deploying,
  deployBlockedBy,
  floating = false,
}: DesignerHeaderProps) {
  const status = saveStatus(saveState, deployedVersion);
  const saved = saveState.kind === 'saved';
  return (
    <Group
      justify="space-between"
      wrap="nowrap"
      gap="md"
      px={floating ? 0 : 'md'}
      py={floating ? 0 : 10}
      align="flex-start"
      className={floating ? classes.floatingBar : classes.bar}
    >
      <Group gap="sm" wrap="nowrap" className={floating ? classes.card : undefined} style={{ flex: floating ? '0 1 auto' : 1, minWidth: 0 }}>
        <Tooltip label="Back to processes">
          <ActionIcon variant="subtle" color="gray" size="lg" aria-label="Back to processes" onClick={onBack}>
            <ArrowLeft size={18} />
          </ActionIcon>
        </Tooltip>
        <ThemeIcon variant="light" color="indigo" radius="md" size="lg" visibleFrom="sm">
          <Network size={18} />
        </ThemeIcon>
        <Box style={{ flex: 1, minWidth: 0, maxWidth: 520 }}>
          <TextInput
            variant="unstyled"
            aria-label="Process name"
            placeholder="Name this process"
            value={processName}
            onChange={(event) => onNameChange(event.currentTarget.value)}
            classNames={{ input: classes.name }}
          />
          <Group gap={8} wrap="nowrap">
            <Tooltip label="What other processes and the API call it by">
              <Badge
                variant="light"
                color="gray"
                size="sm"
                radius="sm"
                styles={{ label: { textTransform: 'none', fontWeight: 500 } }}
              >
                {processKey}
              </Badge>
            </Tooltip>
            {/*
              Said only of what the server holds. It used to read "no unsaved
              changes" whenever the canvas matched the deployed version, while
              the work itself was only in this browser's storage and nowhere
              anybody else, or the process list, could see it.
            */}
            <Text
              size="xs"
              c={STATUS_COLOR[status.tone]}
              truncate
              role="status"
              aria-live="polite"
              title={status.text}
            >
              {status.text}
            </Text>
          </Group>
        </Box>
      </Group>

      <Group gap="sm" wrap="nowrap" className={floating ? classes.card : undefined}>
        {/*
          Two halves of one screen rather than two screens: you simulate the
          thing you are editing, on the diagram you are looking at. In the URL
          so the mode is linkable.
        */}
        {/*
          Two drawings of one process: the paths it takes, and who does each
          step. The lanes are read from each step's "Who does this", so there is
          nothing to draw and nothing to keep in step by hand.
        */}
        <SegmentedControl
          size="xs"
          radius="md"
          value={lanes ? 'lanes' : 'flow'}
          onChange={(value) => onLanesChange(value === 'lanes')}
          data={[
            { value: 'flow', label: 'Flow' },
            { value: 'lanes', label: 'Who does what' },
          ]}
          aria-label="Show the flow, or who does each step"
        />

        <SegmentedControl
          size="xs"
          radius="md"
          value={simulating ? 'simulate' : 'design'}
          onChange={(value) => onModeChange(value as 'design' | 'simulate')}
          data={[
            { value: 'design', label: 'Design' },
            { value: 'simulate', label: 'Simulate' },
          ]}
          aria-label="Design or simulate this process"
        />

        {!simulating && <IssuesButton issues={issues} onSelect={onSelectIssue} />}

        <Menu position="bottom-end" shadow="md" width={220}>
          <Menu.Target>
            <Tooltip label="More">
              <ActionIcon variant="default" size={30} aria-label="More actions" loading={importing || exporting}>
                <MoreHorizontal size={16} />
              </ActionIcon>
            </Tooltip>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Label>BPMN file</Menu.Label>
            <Menu.Item leftSection={<FileUp size={14} />} onClick={onImport} rightSection={<Text size="xs" c="dimmed">Ctrl I</Text>}>
              Import…
            </Menu.Item>
            <Menu.Item leftSection={<Download size={14} />} onClick={onExport} rightSection={<Text size="xs" c="dimmed">Ctrl E</Text>}>
              Export
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>

        {/*
          Was the filled primary button on an empty, invalid process — the
          most prominent control on screen offering the one action that could
          not succeed. It is disabled until the process has something to deploy
          and no blocking errors, and says why.
        */}
        {/*
          Saving keeps the work as a draft, which only the designer and the
          process list see. Deploying is the separate step that makes it the
          version new runs start on. The draft also saves itself a moment
          after the canvas stops changing; this is for not waiting.
        */}
        {!simulating && (
          <Tooltip
            label={
              saveState.kind === 'conflict'
                ? 'Reload to see the other changes first'
                : `Save your work as a draft now (${SAVE_SHORTCUT}). It also saves by itself as you edit. Nothing runs until you deploy.`
            }
          >
            <Button
              variant="default"
              size="xs"
              leftSection={saved ? <Check size={14} /> : <Save size={14} />}
              onClick={onSaveDraft}
              loading={saveState.kind === 'saving'}
              disabled={!canSaveNow(saveState)}
              data-disabled={!canSaveNow(saveState) ? true : undefined}
            >
              {saved ? 'Saved' : 'Save'}
            </Button>
          </Tooltip>
        )}

        <Tooltip label={deployBlockedBy ?? 'Deploy this version so new instances can start on it'}>
          <Button
            variant="filled"
            color="indigo"
            size="xs"
            leftSection={<Rocket size={14} />}
            onClick={onDeploy}
            loading={deploying}
            disabled={deployBlockedBy !== null}
            data-disabled={deployBlockedBy !== null ? true : undefined}
          >
            Deploy
          </Button>
        </Tooltip>
      </Group>
    </Group>
  );
}

