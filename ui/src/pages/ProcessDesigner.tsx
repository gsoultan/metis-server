import {
  ReactFlow,
  Background,
  Controls,
  BackgroundVariant,
  Panel,
  MiniMap,
  type Node,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Alert,
  Button,
  CloseButton,
  Group,
  Text,
  Badge,
  Notification,
  Box,
  useComputedColorScheme,
} from '@mantine/core';
import { Save, MousePointer2 } from 'lucide-react';
import { CanvasToolbar } from '../components/designer/CanvasToolbar';
import { LaneLabels } from '../components/designer/WhoLaneNode';
import { DesignerHeader } from '../components/designer/DesignerHeader';
import { RunHeader } from '../components/designer/RunHeader';
import { useInstance } from '../hooks/useInstances';
import { EmptyCanvasHint } from '../components/designer/EmptyCanvasHint';
import { DesignerSidebar } from '../components/DesignerSidebar';
import { NodeActionsContext } from '../components/designer/NodeActionsContext';
import classes from './ProcessDesigner.module.css';
import { PropertyPanel } from '../components/PropertyPanel';
import { DesignerModals } from '../components/DesignerModals';
import { DeployVersionModal } from '../components/DeployVersionModal';
import { nodeTypes } from '../components/bpmnNodeTypes';
import { edgeTypes } from '../components/designer/edgeTypes';
import { presentEdges } from '../domain/edgePresentation';
import { SimulationAnswerCard, SimulationRail, SimulationTransport } from '../components/simulation';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { decorateEdges, decorateNodes } from '../domain/simulationCanvas';
import { nodesInLanes, WHO_LANE } from '../domain/swimlanes';
import { answerKindFor } from '../domain/simulationScenario';
import { canFollow } from '../domain/canvasPlacement';
import { useProcessDesigner } from '../hooks/useProcessDesigner';
import { useSimulation } from '../hooks/useSimulation';
import { useSimulationCases } from '../hooks/useSimulationCases';
import { useSimulationTarget } from '../hooks/useSimulationTarget';
import { useAppStore } from '../store/useAppStore';
import type { BPMNNodeData, BPMNEdgeData } from '../types/bpmn';

/** A fit that keeps the diagram clear of the cards floating over the canvas. */
/** Where the lanes view opens: clear of the header cards and the tool rail. */
const LANE_VIEW_TOP = 110;
const LANE_VIEW_LEFT = 0;

const FIT = {
  padding: { top: '96px', left: '150px', right: '120px', bottom: '48px' },
  maxZoom: 1.1,
} as const;

export function ProcessDesigner({
  definitionId,
  instanceId,
  onViewInstance,
}: {
  definitionId?: string | null;
  instanceId?: string | null;
  onViewInstance?: (id: string, defId: string) => void;
}) {
  const search = useSearch({ from: '/_authenticated/designer' });
  // React Flow's minimap, controls and edges follow the app's theme, not the computer's.
  const colorMode = useComputedColorScheme('light');
  const navigate = useNavigate();

  const designer = useProcessDesigner({
    definitionId,
    instanceId,
    initialName: search.name,
    initialKey: search.key,
    initialTemplate: search.template,
    openDraftKey: search.draft,
    // A process never deployed is opened again by its draft, so the address
    // names it once it has one: a reload, or a link sent to a colleague,
    // opens the same work.
    onDraftSavedUnder: (key) => {
      if (definitionId || search.draft === key) return;
      void navigate({
        to: '/designer',
        search: { draft: key, ...(search.mode ? { mode: search.mode } : {}) },
        replace: true,
      });
    },
  });

  const {
    nodes, edges,
    selectedNode, selectedEdge,
    processName, processKey,
    reactFlowInstance, setReactFlowInstance,
    componentsOpened, openComponents, closeComponents, toggleComponents,
    spotlightOpened, closeSpotlight,
    checklistOpened, closeChecklist,
    rolloutOpened, closeRollout, versions, deploying,
    clearCanvasOpened, closeClearCanvas, confirmClearCanvas,
    saveState,
    history, historyIndex,
    issues,
    remoteCursors,
    createDefinition, exportMutation, importMutation,
    fileInputRef,
    onMouseMove, handleProcessNameChange,
    onNodesChange, onNodeDragStop, onEdgesChange, onConnect,
    onDragOver, onDrop, addNodeAt, selectById,
    onNodeClick, onEdgeClick, onPaneClick,
    deleteSelected, clearCanvas, onAutoLayout,
    updateNodeData, updateEdgeData,
    proceedWithSave, deployAnyway, onSave, onExport, onImport,
    offeredDraft, offeredDraftAge, restoreDraft, discardDraft,
    handleFileChange,
    undo, redo,
  } = designer;

  // All state and handlers come from the hook — no duplicate logic here.

  /*
   * A run of the process, not the process. Opening one used to open the
   * editor, Deploy and all, so somebody looking at one expense could change
   * the live process for every other. Over a run the diagram can be read,
   * panned and clicked, and nothing on it can be changed.
   */
  const viewingRun = Boolean(instanceId);
  const { data: runData } = useInstance(instanceId ?? null);
  const run = runData?.instance;

  /**
   * Issues that make a deploy fail rather than merely warn.
   *
   * Warnings stay deployable on purpose: a process with an unreachable node is
   * odd but runnable, and refusing to save it would trap somebody mid-edit.
   */
  const blockingIssues = issues.filter((issue) => issue.severity === 'error').length;

  /*
   * Simulation mode.
   *
   * Runs the canvas: the loaded version while the canvas still matches it, a
   * draft once it does not. Either way the run happens on the server, on the
   * real engine, and nothing it does is kept. See useSimulationTarget.
   */
  const currentProjectId = useAppStore((state) => state.currentProjectId);
  const simulating = search.mode === 'simulate';

  const simulationTarget = useSimulationTarget({
    active: simulating,
    projectId: currentProjectId,
    deployed: designer.deployed,
    processName,
    processKey,
    nodes,
    edges,
  });

  const sim = useSimulation(simulationTarget);
  const savedCases = useSimulationCases(sim, currentProjectId, processKey, simulating);

  /*
   * The canvas the simulation draws on is the designer's own, dressed. Nothing
   * about the model changes — only opacity, outlines and which edges animate —
   * so switching back to Design leaves exactly what was there.
   */
  const decoration = useMemo(
    () => ({
      // Dressed as soon as the mode is on, not only once a run exists: the
      // answers somebody has already given show on the diagram before the first
      // Run, which is how they can see what is set up.
      active: simulating,
      nodeStates: sim.nodeStates,
      flowStates: sim.flowStates,
      tokens: sim.step?.tokens ?? [],
      awaiting: sim.editing ?? sim.run?.awaitingNode ?? null,
      answered: sim.answered,
    }),
    [simulating, sim.nodeStates, sim.flowStates, sim.step, sim.editing, sim.run, sim.answered],
  );

  const decoratedNodes = useMemo(() => decorateNodes(nodes, decoration), [nodes, decoration]);
  const canvasEdges = useMemo(() => decorateEdges(presentEdges(edges, nodes), decoration), [edges, nodes, decoration]);

  /*
   * Who does what: the same steps, each moved into the lane of whoever does
   * it. Worked out from the steps on every change, so a step whose "Who does
   * this" is changed in its settings moves lane straight away. Nothing about
   * the model changes, and its own layout is still there in Flow.
   *
   * Steps are not dragged or joined here: where a step sits is decided by
   * who does it and when, and Flow is where the diagram is drawn.
   */
  const [lanes, setLanes] = useState(readLanesChoice);
  const showLanes = lanes && !viewingRun;
  const canvasNodes = useMemo(
    () => (showLanes ? nodesInLanes(decoratedNodes, edges) : decoratedNodes),
    [showLanes, decoratedNodes, edges],
  );
  /*
   * Lanes run as long as the process does, so fitting the whole width shrinks
   * a long one until nothing can be read. The view opens at its start instead,
   * readable, with every lane in sight, and pans along like a timeline.
   */
  const showLaneStart = useCallback(() => {
    if (reactFlowInstance === null || canvasRef.current === null) return;
    const bands = reactFlowInstance.getNodes().filter((node) => node.type === WHO_LANE);
    if (bands.length === 0) return;
    const height = Math.max(...bands.map((band) => band.position.y + (band.height ?? 0)));
    const room = canvasRef.current.clientHeight - LANE_VIEW_TOP - 64;
    const zoom = Math.min(1, Math.max(0.6, room / height));
    void reactFlowInstance.setViewport({ x: LANE_VIEW_LEFT, y: LANE_VIEW_TOP, zoom }, { duration: 200 });
  }, [reactFlowInstance]);

  const changeLanes = useCallback(
    (next: boolean) => {
      setLanes(next);
      rememberLanesChoice(next);
      // After React Flow has the new places, or it frames the old ones.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => (next ? showLaneStart() : reactFlowInstance?.fitView(FIT))),
      );
    },
    [reactFlowInstance, showLaneStart],
  );

  // A process opened straight into lanes starts at its beginning too.
  const framedLanesFor = useRef<string | null>(null);
  useEffect(() => {
    if (!showLanes || nodes.length === 0 || reactFlowInstance === null) return;
    const key = `${processKey}:${nodes.length}`;
    if (framedLanesFor.current === key) return;
    framedLanesFor.current = key;
    requestAnimationFrame(() => requestAnimationFrame(showLaneStart));
  }, [showLanes, nodes.length, processKey, reactFlowInstance, showLaneStart]);
  const onCanvasNodesChange = useMemo<typeof onNodesChange>(
    () =>
      showLanes
        ? (changes) =>
            onNodesChange(
              changes.filter(
                (change) =>
                  (change.type === 'select' || change.type === 'dimensions') && !change.id.startsWith(`${WHO_LANE}:`),
              ),
            )
        : onNodesChange,
    [showLanes, onNodesChange],
  );

  /*
   * Clicking a step in simulate mode answers it.
   *
   * Only steps that have something outside them to answer for — a person, a
   * service, a message. A gateway or a decision table runs for real, so there
   * is nothing to say about it and clicking one does nothing rather than
   * opening an empty card.
   */
  const answerNode = useCallback(
    (nodeId: string) => {
      const node = nodes.find((candidate) => candidate.id === nodeId);
      const kind = answerKindFor(node?.type);
      if (kind === null) return;
      sim.startAnswering(nodeId, kind);
    },
    [nodes, sim],
  );

  const onSimulationNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node<BPMNNodeData>) => answerNode(node.id),
    [answerNode],
  );

  /** What the diagram calls a node, for the sentences simulation writes. */
  const labelOf = useCallback(
    (nodeId: string) => {
      const found = nodes.find((node) => node.id === nodeId);
      return typeof found?.data.label === 'string' && found.data.label !== '' ? found.data.label : nodeId;
    },
    [nodes],
  );

  const awaitingNode = sim.editing;
  const awaitingLabel = useMemo(() => {
    const found = nodes.find((node) => node.id === awaitingNode);
    return typeof found?.data.label === 'string' ? found.data.label : (awaitingNode ?? '');
  }, [nodes, awaitingNode]);

  const deployBlockedBy =
    nodes.length === 0
      ? 'Add at least one step before deploying'
      : blockingIssues > 0
        ? `Fix ${blockingIssues} ${blockingIssues === 1 ? 'problem' : 'problems'} before deploying`
        : null;

  const nodeActions = useMemo(
    () => ({ addAfter: designer.addNodeAfter, remove: designer.removeNode }),
    [designer.addNodeAfter, designer.removeNode],
  );

  /** The middle of the visible canvas, on screen: where a clicked step lands. */
  const canvasRef = useRef<HTMLDivElement>(null);
  const addAtCentre = useCallback(
    (type: string, data: Partial<BPMNNodeData> = {}) => {
      const bounds = canvasRef.current?.getBoundingClientRect();
      if (!bounds) return;
      // Offset by roughly half a step, so the step's middle — not its corner —
      // lands in the middle of the view.
      addNodeAt(type, data, { x: bounds.left + bounds.width / 2 - 90, y: bounds.top + bounds.height / 2 - 40 });
    },
    [addNodeAt],
  );

  /*
   * Keeps the selected step in view.
   *
   * The settings now open beside the diagram instead of over it, which takes
   * 440px off the right of the canvas — often exactly where the step just
   * clicked was. If the step ends up behind the panel, or off any other edge,
   * the view pans to it, at the zoom the person chose.
   */
  const selectedId = selectedNode?.id ?? null;
  useEffect(() => {
    if (selectedId === null || reactFlowInstance === null) return;
    // After layout, so the canvas has already narrowed for the panel.
    const frame = requestAnimationFrame(() => {
      const node = reactFlowInstance.getInternalNode(selectedId);
      const bounds = canvasRef.current?.getBoundingClientRect();
      if (!node || !bounds) return;
      const { zoom } = reactFlowInstance.getViewport();
      const at = node.internals.positionAbsolute;
      const width = node.measured.width ?? 180;
      const height = node.measured.height ?? 60;
      const corner = reactFlowInstance.flowToScreenPosition(at);
      const margin = 24;
      // The settings card covers the right of the canvas, the cards at the
      // top its first 64px, and the tool rail its left edge.
      const hidden =
        corner.x < bounds.left + 72 + margin ||
        corner.y < bounds.top + 64 + margin ||
        corner.x + width * zoom > bounds.right - 434 - margin ||
        corner.y + height * zoom > bounds.bottom - margin;
      if (hidden) {
        // Centred in the part of the canvas the card leaves showing.
        const shift = (434 - 72) / 2 / zoom;
        void reactFlowInstance.setCenter(at.x + width / 2 + shift, at.y + height / 2, { zoom, duration: 300 });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [selectedId, reactFlowInstance]);

  return (
    <Box h="calc(100vh - 60px)" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {offeredDraft && !viewingRun && (
        /*
          Unsaved work this browser kept after the last deploy. It is offered
          rather than applied: the draft could be an abandoned experiment, and
          silently replacing what the server returned would be worse than
          losing it.
        */
        <Alert
          color="blue"
          variant="light"
          radius={0}
          title="You have unsaved changes to this process"
          icon={<Save size={18} />}
        >
          <Group justify="space-between" align="center" wrap="nowrap">
            <Text size="sm">
              This browser kept changes {offeredDraftAge} that were never deployed.
            </Text>
            <Group gap="xs" wrap="nowrap">
              <Button size="xs" variant="filled" onClick={restoreDraft}>
                Restore them
              </Button>
              <Button size="xs" variant="subtle" color="gray" onClick={discardDraft}>
                Discard
              </Button>
            </Group>
          </Group>
        </Alert>
      )}

      <input
        type="file"
        ref={fileInputRef}
        style={{ display: 'none' }}
        accept=".bpmn,.xml"
        onChange={handleFileChange}
      />

      <Box style={{ flex: 1, display: 'flex', minHeight: 0, overflow: 'hidden' }}>
        <Box ref={canvasRef} className={classes.canvas}>
        <NodeActionsContext.Provider value={simulating || viewingRun || showLanes ? null : nodeActions}>
        <ReactFlow<Node<BPMNNodeData>, Edge<BPMNEdgeData>>
          proOptions={{ hideAttribution: true }}
          colorMode={colorMode}
          nodes={canvasNodes}
          edges={canvasEdges}
          onNodesChange={onCanvasNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={viewingRun || showLanes ? undefined : onConnect}
          onInit={setReactFlowInstance}
          onMouseMove={onMouseMove}
          onDrop={viewingRun || showLanes ? undefined : onDrop}
          onDragOver={viewingRun || showLanes ? undefined : onDragOver}
          nodesDraggable={!viewingRun && !showLanes}
          nodesConnectable={!viewingRun && !showLanes}
          edgesReconnectable={!viewingRun && !showLanes}
          deleteKeyCode={viewingRun || showLanes ? null : undefined}
          onNodeClick={simulating ? onSimulationNodeClick : onNodeClick}
          onNodeDragStop={onNodeDragStop}
          onEdgeClick={onEdgeClick}
          onPaneClick={simulating ? sim.stopAnswering : onPaneClick}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          fitView
          fitViewOptions={FIT}
          style={{ width: '100%', height: '100%' }}
        >
          {showLanes && nodes.length > 0 && !simulating && (
            <Panel position="bottom-center">
              <Text size="xs" c="dimmed" className={classes.lanesHint}>
                A step moves lane when you change who does it. Draw and join steps in Flow.
              </Text>
            </Panel>
          )}
          {showLanes && <LaneLabels bands={canvasNodes} />}
          <Background
            variant={BackgroundVariant.Dots}
            gap={22}
            size={1.4}
            color="light-dark(var(--mantine-color-gray-4), var(--mantine-color-dark-4))"
          />
          {/* Only once there is something to navigate. On an empty canvas the
              minimap is a blank rectangle floating over the grid — it reads as
              a rendering fault rather than as an empty map, which is the first
              thing a new user sees. */}
          {nodes.length > 0 && (
          <MiniMap
            pannable
            zoomable
            ariaLabel="Overview of the whole diagram"
            position={showLanes ? 'bottom-right' : 'bottom-left'}
            style={showLanes ? undefined : { marginLeft: 76 }}
            className={classes.minimap}
            maskColor="light-dark(rgba(241, 243, 245, 0.7), rgba(26, 27, 30, 0.7))"
            nodeBorderRadius={6}
            nodeStrokeWidth={2}
            nodeStrokeColor={(n) => {
              if (n.type === WHO_LANE) return 'var(--mantine-color-default-border)';
              if (n.type === 'startEvent') return 'var(--mantine-color-green-6)';
              if (n.type === 'endEvent') return 'var(--mantine-color-red-6)';
              return 'var(--mantine-color-indigo-4)';
            }}
            nodeColor={(n) => {
              if (n.type === WHO_LANE) return n.data.shaded ? 'var(--app-surface-subtle)' : 'var(--mantine-color-body)';
              if (n.type === 'startEvent') return 'var(--mantine-color-green-light)';
              if (n.type === 'endEvent') return 'var(--mantine-color-red-light)';
              return 'var(--mantine-color-indigo-light)';
            }}
          />
          )}

          {/* Over a run the tool rail is gone (it adds, deletes and undoes),
              so zoom and fit come from here. */}
          {viewingRun && <Controls showInteractive={false} position="bottom-right" />}

          {/* Remote Cursors Overlay */}
          {Object.entries(remoteCursors).map(([id, cursor]) => (
            <Box
              key={id}
              style={{
                position: 'absolute',
                left: cursor.x,
                top: cursor.y,
                pointerEvents: 'none',
                zIndex: 1000,
                transition: 'all 0.05s linear'
              }}
            >
              <MousePointer2 size={16} fill="var(--mantine-color-blue-6)" color="white" />
              <Badge size="xs" variant="filled" color="blue" style={{ marginLeft: 8, transform: 'translateY(-10px)' }}>{cursor.name}</Badge>
            </Box>
          ))}


          {nodes.length === 0 && !simulating && (
            <Panel position="top-center" style={{ marginTop: 96 }}>
              <EmptyCanvasHint
                paletteOpen={componentsOpened}
                onAddStart={() => addAtCentre('startEvent', {})}
                onShowPalette={openComponents}
              />
            </Panel>
          )}

          {/*
            The question a step is asking, anchored to the step. NodeToolbar has
            to live inside ReactFlow to know where its node is, which is why it
            is here rather than beside the rail.
          */}
          {simulating && awaitingNode !== null && (
            <SimulationAnswerCard sim={sim} nodeId={awaitingNode} label={awaitingLabel} />
          )}
        </ReactFlow>
        </NodeActionsContext.Provider>

          {viewingRun && instanceId ? (
            <RunHeader
              processName={processName}
              instanceId={instanceId}
              status={run?.status ?? ''}
              currentSteps={(run?.activeNodes ?? []).map((step) => labelOf(typeof step === 'string' ? step : step.id))}
              onBack={() => navigate({ to: '/instances' })}
              onOpenProcess={() => navigate({ to: '/designer', search: { definitionId: definitionId ?? undefined } })}
            />
          ) : (
            <DesignerHeader
                  floating
              processName={processName}
              onNameChange={handleProcessNameChange}
              processKey={processKey}
              saveState={saveState}
              onSaveDraft={designer.onSaveDraft}
              deployedVersion={designer.deployed?.version ?? null}
              simulating={simulating}
              lanes={showLanes}
              onLanesChange={changeLanes}
              onModeChange={(mode) =>
                navigate({
                  to: '/designer',
                  search: { ...search, mode },
                  replace: true,
                })
              }
              issues={issues}
              onSelectIssue={selectById}
              onBack={() => navigate({ to: '/models', search: { tab: 'processes' } })}
              onImport={onImport}
              onExport={onExport}
              importing={importMutation.isPending}
              exporting={exportMutation.isPending}
              onDeploy={onSave}
              deploying={createDefinition.isPending}
              deployBlockedBy={deployBlockedBy}
            />
          )}

          {/*
            Canvas first: the diagram runs edge to edge, and everything else
            floats over it — the name and actions in two cards at the top, the
            tools in a rail down the left, the building blocks in a flyout from
            its "+", and a step's settings in a card on the right.
          */}
          {!simulating && !viewingRun && !showLanes && (
            <Box className={classes.rail}>
              <CanvasToolbar
                vertical
                paletteOpen={componentsOpened}
                onTogglePalette={toggleComponents}
                canUndo={historyIndex > 0}
                canRedo={historyIndex < history.length - 1}
                undoSteps={Math.max(historyIndex, 0)}
                onUndo={undo}
                onRedo={redo}
                onZoomIn={() => reactFlowInstance?.zoomIn()}
                onZoomOut={() => reactFlowInstance?.zoomOut()}
                onFit={() => reactFlowInstance?.fitView(FIT)}
                onAutoLayout={onAutoLayout}
                onClear={clearCanvas}
              />
            </Box>
          )}

          {!simulating && !viewingRun && componentsOpened && (
            <Box component="aside" aria-label="Building blocks" className={classes.flyout}>
              <Group justify="space-between" wrap="nowrap" mb={2}>
                <Text fw={700} size="sm">
                  Add a step
                </Text>
                <CloseButton size="sm" aria-label="Hide building blocks" onClick={closeComponents} />
              </Group>
              {/* Says what a click will do, because with a step selected it
                  does more than add: it joins the new step on after it. */}
              <Text size="xs" c="dimmed" mb="sm" lineClamp={2}>
                {selectedNode && canFollow(String(selectedNode.type))
                  ? `Click to add after “${labelOf(selectedNode.id)}”, or drag onto the canvas`
                  : 'Click to add, or drag onto the canvas'}
              </Text>
              <Box style={{ flex: 1, minHeight: 0 }}>
                <DesignerSidebar embedded onAdd={addAtCentre} />
              </Box>
            </Box>
          )}

          {/*
            Not in simulate mode: a run is a trace of the model as it was when
            the run started, and editing mid-trace would leave the canvas
            showing a diagram the steps below it never ran on.
          */}
          {!simulating && (
            <PropertyPanel
              floating
              selectedNode={selectedNode}
              selectedEdge={selectedEdge}
              onClose={designer.closeSelection}
              onDelete={deleteSelected}
              updateNodeData={updateNodeData}
              updateEdgeData={updateEdgeData}
              nodes={nodes}
              edges={edges}
              instanceId={instanceId}
              onViewInstance={onViewInstance}
              readOnly={viewingRun}
            />
          )}
        </Box>


        {simulating && (
          <Box
            w={340}
            style={{
              flexShrink: 0,
              overflow: 'hidden',
              borderLeft: '1px solid light-dark(var(--mantine-color-gray-2), var(--mantine-color-dark-4))',
              backgroundColor: 'light-dark(var(--mantine-color-white), var(--mantine-color-dark-7))',
            }}
          >
            <SimulationRail
              sim={sim}
              cases={savedCases}
              target={simulationTarget}
              labelOf={labelOf}
              instanceId={instanceId ?? undefined}
              onAnswerAwaiting={answerNode}
            />
          </Box>
        )}
      </Box>

      {simulating && <SimulationTransport sim={sim} />}

      <DesignerModals
        checklistOpened={checklistOpened}
        closeChecklist={closeChecklist}
        issues={issues}
        onDeployAnyway={deployAnyway}
        spotlightOpened={spotlightOpened}
        closeSpotlight={closeSpotlight}
        clearCanvasOpened={clearCanvasOpened}
        closeClearCanvas={closeClearCanvas}
        confirmClearCanvas={confirmClearCanvas}
        onImport={onImport}
        onExport={onExport}
        onSave={onSave}
        onAutoLayout={onAutoLayout}
        undo={undo}
        clearCanvas={clearCanvas}
      />

      {/*
        Asked before a redeploy, never before the first deploy: the choice is
        which version new instances start on, and until one is already live
        there is nothing to choose between.
      */}
      <DeployVersionModal
        opened={rolloutOpened}
        onClose={closeRollout}
        processName={processName}
        versions={versions}
        deploying={deploying}
        onDeploy={proceedWithSave}
      />

      {createDefinition.isSuccess && (
        <Notification 
          icon={<Save size={18} />} 
          color="teal" 
          title="Success" 
          onClose={() => createDefinition.reset()}
          style={{ position: 'fixed', bottom: 20, right: 20, zIndex: 1000 }}
        >
          Process definition deployed successfully!
        </Notification>
      )}
    </Box>
  );
}

const LANES_KEY = 'metis.designer.lanes';

/** Whether this browser last looked at a process as lanes. Only a convenience. */
function readLanesChoice(): boolean {
  try {
    return window.localStorage.getItem(LANES_KEY) === '1';
  } catch {
    return false;
  }
}

function rememberLanesChoice(lanes: boolean): void {
  try {
    window.localStorage.setItem(LANES_KEY, lanes ? '1' : '0');
  } catch {
    // Private windows and blocked storage: the view still switches.
  }
}
