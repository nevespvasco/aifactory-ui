# Changelog

## 0.7.2 (2026-12-17): neutral example names

- No API or behaviour changes. Stories and prop docs use neutral example names (`acme.dev`, `Acme`).

## 0.7.1 (2026-12-17): npm package page

- No code changes. The README opens with an npm-facing introduction and a quick example, maintainer notes moved to the end, and `package.json` gains `keywords`.

## 0.7.0 (2026-12-14): pixel mirror of the reference

Items are being rebuilt to match the reference at rest, in motion and on hover, focus and click.
New props are optional and nothing was renamed or removed unless a line below says so. This list collects what changes
for an app: new API, changed defaults, and behaviour that is different from 0.6.

### Package name and registry (breaking)

- The package is renamed from `@nevespvasco/dark-ui-kit` to `aifactory-ui` and is published on npmjs.com (public, MIT) instead of GitHub Packages. Change the import specifiers and the dependency name in apps, and drop the `@nevespvasco:registry=...` line from their `.npmrc`.

### Changed behaviour (check these when upgrading)

- Chat screens (`ChatLayout`, `CenterChat`, `AssistantHome`, `AiChatSpend`, `AiChatWorkflow`): composers default to `size="small"` drawn at 0.872 zoom (13.8 px text); `CenterChat` and `ChatLayout` no longer draw their own bordered card inside the AppShell card; the thread is drawn in native px (no zoom). Default labels: assistant-home panel button "Open workspace", `SourcesBar` "Copy answer" / "Download chart" / "Try again", workflow canvas "Follow the run". The unread dot is `role="img"` ("Unread"). New optional API: `AssistantSidebar.unreadLabel`, `AssistantHome.panelLabel`/`onPanel`, `SpendBar.amount`, `AiChatSpend.onBarSelect`/`chart.groupLabel`, `SpendAmountKind` `"barFull"`, `AiChatWorkflow` labels `canvas`, `output.tabsLabel`, `output.dataLabel`.
- Onboarding screens (`OnboardingFlow`, `OnboardingLayout`, `FlowChipInput`, onboarding-website): header, title, progress and footer follow the reference sizes; Back / Log out / Back-Continue footer use local 25.6 px buttons instead of `Button sm`; the logo is `role="img"` (default name "Lumen"); done steps are grey instead of green; the frame glow is a taller two-colour gradient. New optional API: `OnboardingPreview` (the reference dashboard panel), `OnboardingFlow` `previewBleed` and labels `logo`, `stepOf`; `FlowChipInput` `continueLabel`, `onContinue`, `hiddenChips`, `glow`; `OnboardingWebsite` `continueLabel`, `onContinue`, `preview.labels`.
- Agent app screens (`AgentApp`, `StatusTag`, agent-schedules, agent-tasks): the search placeholder is "Search…", the brand tile is the AppShell default unless `mark` is passed, nav icons follow the AgentFrame set, and the nav count badge is 12.71 px; `StatusTag` is 18.8 px high with new warning/danger/neutral colours; the default `closeTab` label is "Close {tab}" and the panel toggle "Close schedule" / "Close task". New optional API: `AgentApp` `bar`, `asideName`; exports `AgentHeader`, `AsidePanel`; schedules `ScheduleActivity.runLabels`, labels `detail`, `row`, `skipRun`; tasks `TaskRow.color`, `onOpenArtifact`, labels `total`, `show`, `detail`, `row`, `group`, `decideIn`, `stepDone`, `stepWaiting`.
- Product screens (`ProductApp`, kanban, folder): `ProductApp` uses the AppShell workspace tile and spacing; the Kanban Board/List toggle is a `radiogroup` of `radio`s instead of pressed buttons; kanban cards are `ring-card` articles (focusable buttons with `onSelectTask`); the folder title glyph is a mono `FolderOpen`, its breadcrumb is a plain `nav`.
- `Card`: no border any more; it is drawn with the `ring-card` hairline (box-shadow). Content inside moves up 1px.
- `Kbd`: default key cap restyled.
- `DropdownMenu`: default `sideOffset` is 6; new surface and enter/exit keyframes for every menu built on it.
- `Dialog`: rebuilt to the reference's structure; props unchanged.
- `AgentMonitor`: new optional `AgentMonitorStep.tool`, labels `stepPeek` and `unfoldCard`; the default `summary` drops " – task" when the task is empty; `collapsed` renders a folded pill button with step-icon chips.
- `AgentHandoff`: the agent card opens its panel while idle too, its `aria-label` uses `upNext` while idle, queue sections clip overflow.
- `PlanVsActual`: new optional `activeStepId`, `defaultActiveStepId`, `onActiveStepChange`; rows are focusable, hover or focus dims unrelated rows, draws connectors to parents and children and shows the row cost on focus.
- `ThinkingState`: new optional `expandStagger` (default 70); "+3 more" and "Show less" are one persistent button with a rotating chevron.
- `AgentSteering`: focusing the input during a scripted demo drops the rest of the script and clears the scripted text; the focused input fill is `bg-card`.
- `LatencyRange`: the hover tooltip is centred vertically on the hovered bar's top (minimum `top` 35px).
- `Toaster`: default `duration` is 9000; no 300 ms announce delay; new toasts reflow the stack two frames after mount.
- `OtpInput`: one text field drawn as cells (was one input per cell).
- `TreeView`: default height 334.
- `StepperForm`: only finished steps are buttons.
- `ApprovalCard`: default `ctrlKey` label is "⌘".
- `PromptLibrary`: a listbox, not a Radix ToggleGroup.
- `Rating`: no hover preview.
- `HoverCard`: the trigger is an `<a>`.
- `ToggleGroup`: single-select items are `role=button` with `aria-pressed`.
- `Tooltip`: opens on focus only after a keyboard press (programmatic focus no longer opens it). Hover unchanged.
- `Popover`: the option list is native radios inside labels (was Radix RadioGroup); `onValueChange` timing unchanged.
- `DecisionInbox`: `onDecide` fires at the click; `onDecisionsChange` now fires when the answered row has left
  (`answeredDelay` + 460 ms). Uses its own buttons, not `Button`. Heading reads "1 needs your input" for one.
- `NotificationStack`: cards move with CSS transitions (was motion layout animation).
- `AgentRecap`: an approved or merged item stays in its column with a badge and Undo (was: moves to Done). Retry shows a
  spinner and "Retrying…", then resolves after `retryMs`.
- `DecisionTree`: pager dots are plain spans (no longer tab buttons); `labels.decision` / `decisionN` are unused.
- `AgentTimeSplit`: the tick bar is `aria-hidden` (was `role="img"`); the per-stat labels carry the same information.
- `DelegateBoard`: agent rows are no longer buttons (`labels.assignTo` unused); no hover preview of the suggested agent;
  the demo pauses on focus inside the board (except on the Auto switch); `now` defaults to the clock at mount;
  `formatTime` is `HH:MM`.
- `AgentMetroMap`: chip names include the train's position; hovering or focusing a chip dims the other lines.
- `IntegrationPicker`: `labels.statusNotConnected` is unused (no chip when not connected).
- `JudgeBracket`: each match is one button; `labels.entrant` is unused. Default `startDelay` 1800.
- `CostWaterfall`: rows are `treeitem`s; the metric switch is two buttons (was Radix ToggleGroup).
- `ToolAccessMap`: tabs are plain buttons (was Radix ToggleGroup); cards are always buttons.
- `EmailDraft`: Edit clears the tone selection (`onEdit` unchanged).
- `ProgressTracker`: the story's auto-play stops at the first user click.
- `ProfileMenu`: no grow-on-mount animation of the bar.
- `PlanVsActual`: the run clock ticks in whole simulated seconds; `plannedDetail` / `tookDetail` / `runningDetail`
  gained a trailing argument; a row's name includes its cost.
- `AgentGraph`: a node's accessible name is a sentence ("Researcher, agent, working: …").
- Accessibility pass (contrast to WCAG AA, names that contain the visible text, roles). Colours change by a few alpha points:
  - `FormField`: the character counter is white/47 (was white/30); `FieldSelect`'s chevron is a fixed grey `#8e8e8f` (was black at 40 %, invisible on dark).
  - `DecisionTable`: default `labels.passes` / `labels.fails` read "passes" / "fails" (were "true" / "false"); the case source line is white/48.
  - `AgentLoop`: default `stageLabel` starts with the card's visible text (`name`, `text`, `tokens`) and `artifactLabel` / `feedbackLabel` get an extra trailing argument (`detail`, `countText`) that custom labels should keep in the name; the result badge is read as part of the artifact's name and sits after its text in the DOM; secondary text is white/47-49.
  - `AgentOrgChart`: default `personLabel` reads "leads N people" and `agentLabel` includes the "+N" more tools; custom labels should keep the visible text in order.
  - `AgentQueue`: `AgentQueueJobInfo` gains `timeText` (the text shown next to the title); the default job name starts with the title and that text. The worker stepper's disabled buttons (at 1 / at the maximum) are drawn at 40 % opacity without hover.
  - `ScheduledRuns`: a session cell is named by screen-reader text ahead of its cards (`labels.slot`), no longer by `aria-description`; cards are `role=button` divs inside plain `li`s; text that was white/28-45 is white/47-48; past cards are greyscale with dimmed icons instead of the whole card at 45 % opacity.
  - `CaseModel`: `labels.pending` is read after a file chip whose file has not arrived (no longer deprecated); secondary text is white/48.
  - `BillingSchedule`: `labels.to` is read between the start date and the duration (no longer deprecated).
  - `AgentSequence` and `CompactBreakdown`: message rows / item rows are `role=button` (Enter on key down, Space on key up); the time label is white/47 and the return pill white/50 in `AgentSequence`.
  - `AgentCursors`: the Doc / Table panels keep Radix's `role=tabpanel` and show a focus ring; the inactive tab text is white/50.
  - `ApprovalGates`: the "Full context" panel is `inert` while collapsed; secondary text is white/48 (was white/45 and white/28).
  - `FallbackChain`: header, statuses, provider and cost text are white/47 (were white/45 and white/28).
  - `AgentFrame` / `AsidePanel` tab strip: the close button sits outside `role=tablist` (the tablist holds only the tab); the tab title ends in an ellipsis when it does not fit. `PlanVsActual`: the time and cost stats are a real `dl`. `KeyValue` gets optional `definition` (renders `dt`/`dd`; used by agent-tasks).

- `SetupGuide`: one section open at a time by default (was several; `multiple` restores it); closed sections stay
  mounted; items are buttons with `aria-pressed` (were `role=checkbox`). New `sequential` disables later pending steps.
- `SelfReviewLoop`: before an autoPlay demo starts, the finished state shows without the green "passed" styling.
- `ToggleGroup`: hover colour and background apply to unpressed items only.

### Breaking / behaviour changes

What an existing app can notice without touching its code, and how to get the 0.6 behaviour back where there is a way.

| Change | Restore the old behaviour |
| --- | --- |
| Resize handles on `AgentApp`, `AgentFrame` and `ProductApp` screens are **opt-in** (`resizable`, default off, as in 0.6). The catalogued stories turn them on to match the reference. | Pass `resizable` to the shared frame, or wrap the app in `<ScreenLayoutProvider resizable>` to turn them on for every agent and product screen. |
| `labels.closeTab` is "Close {tab}"; `labels.togglePanel` is "Close task" / "Close run details" / "Close step" / "Close memory"; `labels.more` is "Run options" (agent screens). | Pass the old text in `labels` (or `shell.labels`). |
| Board/List switch of `kanban` and `AgentInbox` is a `radiogroup` of `radio`s (was `aria-pressed` buttons). | None: update tests and selectors (`getByRole("radio", { name: "List" })`). |
| `OtpInput` is one text field drawn as cells (was one input per cell). | None: update tests and selectors; value, `onChange` and `onComplete` are unchanged. |
| `ToggleGroup` single items are `role=button` + `aria-pressed`; `PromptLibrary` is a listbox; `Popover` options are native radios in labels; `HoverCard` trigger is an `<a>`. | None: update role-based selectors. |
| `Card` has no border: it is drawn with the `ring-card` box-shadow hairline and content moves up 1 px. | None: add `className="border border-line shadow-none"` per use if a real border is needed. |
| `Toaster` default `duration` is 9000 ms and the 300 ms announce delay is gone. | Pass `duration` to the toaster or per toast. |
| `TreeView` default `height` is 334. | Pass `height`. |
| `SetupGuide` keeps one section open at a time (was several). | Pass `multiple`. |
| `DecisionTable` default `labels.passes` / `labels.fails` read "passes" / "fails" (were "true" / "false"). | Pass `labels={{ passes: "true", fails: "false" }}`. |
| Secondary text is lighter for AA: `--color-muted` and `--color-subtle` are 0.50 white (were 0.46 / 0.45), and the literal `text-white/45`..`/47` and `/28`..`/42` text in the items moved to `/50`. Dark theme only; icons, placeholders and disabled states keep their level. | Override `--color-muted` / `--color-subtle` after the theme import (`:root { --color-subtle: rgb(255 255 255 / 0.45) }`). |
| `DecisionTable` rows that did not match are drawn in greyscale (were `opacity-55`), so their text keeps its contrast. | `className` on the row cannot restore it: wrap with a CSS `filter` override if needed. |
| Accessible names start from the visible text (WCAG 2.5.3): `AgentTasksScreen` default `labels.row` reads "Ingest pipeline, Picking a queue, Needs you, 2/4 (steps) 4 (artifacts) 4m (updated)" and `labels.group` "Northwind 4 tasks"; `AgentLiveRunScreen` default `labels.suggestion` starts with the visible removed and added text ("1821: suggestion 1 of 9, replace …"); `AgentSchedulesLabels.row` is optional with no default (the row is named by its content); `AgentMemoryScreen` group and memory-row buttons are named by their content (`labels.groupCount` / `groupCountOne` are read by screen readers only); activity rows read time, title, mode, context; inbox-board cards include the description; `AiChatSpend` bars read "$37k, Anthropic: $37,300"; clickable `kanban` cards are named by their content. | Pass the old text in `labels` where a key exists; otherwise none (update tests and selectors). |
| More accessible names follow the visible text (second pass, 28 items). Default `labels` strings that changed: `CitedAnswer.source` ("Tokenwise 1: title"), `ExtractionReview.field` / `SourceMap.field` ("name type value source"), `InlineDiff.suggestionLabel` ("a b, replacement suggestion 2 of 4. Press Y to accept, N to reject."; accept/reject buttons are named "Accept Y" / "Reject N", `acceptSuggestion` / `rejectSuggestion` are now descriptions), `ModelPicker.option` (+ optional `varies`), `GuardrailFunnel.stage` (+ optional `GuardrailStageSummary.caption`), `PetriNet.step` and `TokenFlow.cardSummary` (+ optional trailing arguments), `TraceWaterfall` row, `CostWaterfall` row, `JudgeBracket.match` ("Quarterfinal 1: A, B"), `ReviewCenter.row`, `RunningNow` row, `AgentBoard.agentTile` / `projectCard` / `outputTile`, `AgentCrew.agent`, `AgentHandoff.agent`, `AgentOverlapMap.agent`, `AgentRouter.requestCard` / `taskCard`, `AgentStateMachine` node (`current` is now part of the description), `AgentTree.card` / `toggle`, `AgentTrail` step, `AgentWorkbench` file button, `MemoryGraph.hub`. Controls now named by their content, so these label keys are `@deprecated` and unused: `DecisionTree.agentPickName`, `MemoryGraph.memory`, `RootCauseTree.failureLabel`, `ToolAccessMap.tool`. `RootCauseTree.itemLabel` is now only the description. `AgentCrew` / `AgentFleet` / `AgentTree` items are `treeitem`s inside a `role="none"` wrapper and own their children with `aria-owns`. `CitedAnswer` root is a `div role="group"` (was `article`); `AgentOrchestration` node cards are `div role="group"` / `role="button"` (were `article`). | Pass the old text in `labels` where the key still exists; otherwise none (update tests and selectors). |
| `useFitScale` measures the first ancestor that has a box (it skipped width 0 under a `display: contents` wrapper, so fixed-width illustrations did not shrink there). `ConflictRadar`: the file column is `min(248px, 50%)` and, in a container under 30rem, the agent names are screen-reader only. `ToolCallCard`: a long tool name truncates instead of pushing the status out of the card. Unchanged at the reference size. | None. |
| Light theme text contrast (AA where the surface flips): `--color-muted` / `--color-subtle` are 0.60 black (were 0.45); `--color-accent` / `--color-info` `#0063bd` (were `#0070d6` / `#006dcb`), `--color-success` `#197a45` (was `#1e8a4f`), `--color-warning` `#9a5200` (was `#b25e00`); `text-white/50` text and `text-[#909096]` text have a `light:` counterpart (black 0.60, `#68686e`); light blue, green, amber, red and pink text literals are darker. Dark theme unchanged. Items that keep a fixed dark surface in light (many blocks and illustrations, section bars in the activity screen) still show dark-on-dark text: a light variant to design in 0.8. | Override the tokens inside `[data-theme="light"]` after the theme import. |
| `ParallelAttempts` default `labels.attemptProgress` is "Attempt progress" (was empty, so the progress bars had no name). | Pass the old (empty) text. |
| `Popover` content is named by `title`, else `labels.options`. `AgentFleet` cards that open a step list no longer carry `aria-expanded` (it was not valid on that element; `aria-haspopup="dialog"` stays). `CriticalPath` bars drop `aria-valuetext` (the duration is in their `aria-label`). `ToolCallCard` group toggle is named by its visible text. | None: update tests and selectors. |

### Changed defaults (labels, timing)

- New screens: `AiChatConnection` (connection panel with status, settings and checks beside a chat; resizable chat width) and `ScheduleScreen` (week calendar with up-next list and meeting events). Both take `labels` and callbacks for every action.
- `AgentLiveRunScreen`: new optional `onSuggestion(index, "accept"|"reject")` (Y/N on a focused tracked change; each change is a focusable button), `RunStep.toolSeconds`, optional `call.ms`, `labels.runDetails` and `labels.suggestion`; the defaults of `labels.more` ("Run options"), `labels.closeTab` ("Close {tab}") and `labels.togglePanel` ("Close run details") follow the reference; step start times in the demo are now cumulative (steps run in sequence); the layout uses the reference sizes, so the screen is slightly denser.
- `AgentHandoffsScreen`: new optional `HandoffLane.glyphOpacity` (and on `HandoffRow.from`/`.to`), `onSelectLane`, `onSelectStep`, `onSelectRow`, and `labels` keys `runState`, `handoffs`, `resize`, `start`, `end`, `done`, `running`, `queued`, `lane`, `step`, `row`; the handoffs panel is resizable; the layout uses the reference sizes, so the screen is slightly denser.
- `AgentInboxBoardScreen`: new optional `labels.task` (name of the detail panel) and `labels.summary(needs, running)` (screen-reader summary); the defaults of `labels.closeTab` ("Close {tab}") and `labels.togglePanel` ("Close task") follow the reference; the board/list switch is a `radiogroup`; the layout uses the reference sizes, so the screen is slightly denser.
- Agent screens (`AgentFrame`, `DetailPanel`): `labels.closeTab` is "Close {tab}"; the toggle label is "Close step" (activity) / "Close memory" (memory). New optional props: `asideName`/`name`, `PillTab.countLabel`, `MemoryGroup.accent`/`icon`, memory `onAppliesToPress`, activity `onOpenTask`, labels `show`, `savedCount`, `groupCount`, `groupCountOne`, `detail`, `openTask`.
- `ApprovalGates`: `previousGate` / `nextGate` read "Previous request" / "Next request"; `added` / `removed` read "Added:" / "Removed:".
- `RateLimitPlanner`: `startTime` label is the run name.
- `AgentFinder`: `agentsOf` is the title; `details` "Preview"; `thisAgent` "Information".
- `CommandMenu`: footer shortcut `⌘ K`.
- `ModelRouter`: `routingStrategy` "Strategy"; `fallBackFrom` / `fallBackTo` "If this model fails" / "Retry on"; `costCaption` "Blended cost".
- `ModelUsage`: `usage` label "Model usage, This week".
- `ReasoningSummary`: `signal` is the effort text; `timeline` takes `(title, phases)`.
- `RewindBranches`: `liveBarPercent` unset by default; `contextValue` / `notStarted` copy.
- `RerankList`: `stepMs` 300.
- `SourceMap`: start / step 700 / 650 ms.
- `RootCauseTree`: width 680, `startDelay` 1800.
- `AgentWorkbench`: `activity` label "What it does".
- `AgentInbox`: view labels "Board" / "List"; switch named "Layout"; durations "45s" under a minute.
- `CostWaterfall`: `metric` "Measure by"; modes "Cost" / "Tokens"; `top` "Top".
- `InlineDiff`: `labels.resolved` ends "N suggestions left."
- `Breadcrumb`: `menuLabel` "More crumbs".

### New API (all optional)

- App shell: `AppShell` gets `searchGap` (space between the search button and the nav, default 12.75 px) and `navLabelGap` (space under a nav section label, default 4.5 px); nav and user labels sit about 2.5 px lower and the shortcut `kbd` is slightly taller, so every screen that uses the shell shifts by a pixel or two.
- Settings screens: `SettingsLayout` gets `backHint`, `resizable`, `onSidebarResize`; `SettingsRow` gets `as="label"`; `SettingsCard` renders a named `section` when given `aria-label`; new `SettingsInput`; `PickSelect` gets `placeholder`; `SettingsGeneral` gets `cardLabel`. Settings text uses the reference sizes (13.77 / 12.71 / 25.43 px with tracking), so settings pages are a little denser.
- `ApprovalGates`: `ApprovalGate.steps`, `onApproveWithChanges(gate, note)`, labels for the note form and stopped run.
- `AgentFinder`: `startDelayMs`; agent `summary`, `caption`, `subagents`, `model`, `modelIcon`, `tokens`; stat `dot`, `icon`.
- `CommandMenu`: `animateIn`, item `plainIcon`, labels `command` / `commands`.
- `AgentSequence`: `selected` / `defaultSelected` / `onSelectedChange`, `onParticipantSelect`, participant fields, message `at`, `labels`.
- `PromptHistory`: `activeVersion` pair, `pendingDuration`, item `pixels` / `color` / `pending`, attachment `files`.
- `RewindBranches`: `onAttemptSelect`, labels `laneRunning` / `laneDone`.
- `RerankList`: `onChunkSelect`, `RerankChunk.source`, labels `sources` / `row`.
- `ModelRouter`: `ModelRouterStrategy.vsLive`, `unsavedStatus`, `onRevert`.
- `AgentConsensus`: `startAtResult`, `firstHoldMs`.
- `ReasoningSummary`: `pauseOnInteract`, `openAgent` pair, `panel` pair, `sourcesMore`, `onPhaseClick`, step and agent fields.
- `ModelUsage`: `vendor` pair, series `breakdown`, task `shares` / `values`.
- `AgentFindings`: labels `showAll`, `nothingFound`.
- `AgentMetroMap`: labels `line`, `panel`.
- `SourceMap`: `defaultPaused`, `labels`.
- `JudgeBracket`: labels for groups, matches and the panel.
- `AgentTiming`: `labels`, `TimingLane.glyphOpacity`, `TimingHandoff.task`; hand-offs open a tooltip.
- `AgentWorkbench`: `startDelayMs`, `open` / `onOpenChange`, `details` rows.
- `RootCauseTree`: labels `treeLabel`, `evidence`, `itemLabel`, `failureLabel`.
- `DelegateBoard`: `DelegateAgent.busyFor`, `onQueueItemClick`, labels `autoHint`, `assigned`.
- `IntegrationPicker`: `Integration.tile`, `appTile`, label `disconnect`.
- `MemoryGraph`: `onAssistantSelect`, labels `hub`, `memory`, `summary`.
- `DecisionInbox`: `answeredDelay`.
- `DecisionTree`: option `descriptionNote`, labels for picks and states.
- `AgentActivityLog`: `firstDelay`, `ActivityTarget.href` / `onClick`, `ActivityEvent.kind`.
- `AgentTimeSplit`: `highlightedSegmentId` pair, `statLabel`.
- `CommitTrail`: branch menu (`branches`, `onBranchChange`, `menuOpen` pair), `openId` / `collapsedIds` pairs, commit
  detail fields, `onCommitClick`, `onCopyHash`, `minHeight`, `labels`.
- `GuardrailFunnel`: `tickSchedule`, `allowedIds` pair, stage `rangeValues` / `description`, labels.
- `CostWaterfall`: step `prompt` / `response` / `gap`, `selectedId` pair, labels.
- `ToolAccessMap`: agent `focus` / `tools`, tool `side` / `subtitle` / `history`, `entrance`, `openToolId` pair,
  `onEditInput`, `onReplay`, labels.
- `DecisionPipeline`: `runs` with `run` pair, `paused` pair, `selectedStep` pair, `startDelayMs`, `labels`; `steps` optional.
- `AgentRecap`: `retryMs`, item `resolvedLabel`, labels `retrying` / `button` / `announce`.
- `AgentGraph`: node `status` / `activity`, pulse `delay`, `startDelay`, labels.
- `AgentInbox`: `onRetry`, `intro`, `autoPlayApprove`, item `retry`, `approval.startSeconds`, labels.
- `MessageActions`: `copiedDuration`, `regenerateDuration`, `version` pair with `versionCount`, `noteReason`,
  `onFeedback(reasons, note?)`, labels.
- `InlineDiff`: `autoPlayDelay` takes one delay per step; `labels.resolvedAll`.
- `IntegrationSettings`: `resultDelay`.
- `Popover`: `closeOnFocusOutside`, `closeOnTriggerClick` (both default true).
- `Breadcrumb`: `menuLabel`, `BreadcrumbExplorerLabels.menu`.
- `ToolActivity`: `callsPerTick`, `liveRows`, `accent`, `activeDay` pair (arrow keys read a day); `labels.summary` gets `title`.
- `UsageMeter`: `description` takes an array, `activeCategory` and `activeDay` pairs, `UsagePeriod.dayLabels`, labels;
  `dailyUsage` gets `(avg, name, unit)`. Tabs are a radiogroup.
- `SelfReviewLoop`: `ReviewRound.summary`, `labels.roundSummary`.
- `SetupGuide`: `multiple`, `sequential`.
- `AgentQueue`: `arrivalTimes`, `onJobClick`, `AgentQueueJob.kind`, labels. Workers beyond `concurrency` are no longer
  drawn (no dimmed "Off" row).
- `AgentTree`: label `tree`; default `toggle` and `card` copy.
- `ConflictRadar`: `tableLabel`, `fileLabel`, `workingLabel`, `onStatusClick`; the status chip is a button.
- `AgentMonitor`: the cost ticks on a 0.1 s clock without catching up with wall time; the label under Pause no longer
  plays its entrance on first mount.
- `CommentsPanel`: times and count badges use tabular numerals.
- `DataTable`: `getRowLabel`, `onDeleteSelected`, labels `selectedCount`, `deleteSelected`, `clearSelection`. With
  `onDeleteSelected`, a selection bar replaces "Add row" while rows are selected. Default undo/redo labels follow the
  reference; `labels.selectRow` receives `{ row }`. Clicking a cell announces its address and highlights its column.
- `AgentHandoff`: `openAgentId` / `defaultOpenAgentId` / `onOpenAgentChange`, `expandedItemId` /
  `defaultExpandedItemId` / `onExpandedItemChange`, `onChipAction`, `intro`, labels `close`, `tools`;
  `HandoffItem.brief`, `.tools`, `.chips`. Default queue label is "Handed from X to Y"; `labels.agent` takes an optional
  third `task` argument.
- `ThreatModel`: `selected` / `defaultSelected` / `onSelectedChange` (`ThreatModelSelection`), `labels`
  (`ThreatModelLabels`); node `kind`, `personalData`, `facts`; edge `name`, `dataClass`, `crossing`, `protection`,
  `handling`; new export `ThreatModelPixels`. `flows` defaults to the edge count. Selecting a node or flow opens a
  details panel and pauses the trace.
- `HandoffSwimlanes`: agent `kind`, `description`, `lightColor`; step `description`; `selectedAgent` /
  `defaultSelectedAgent` / `onSelectedAgentChange`, `selectedStep` / `defaultSelectedStep` / `onSelectedStepChange`,
  `formatTaskCount`, `entrance`, new labels (`stepDone` kept, unused). Lanes and steps are buttons that open a detail
  panel.
- `AiAnswer`: `AnswerSource.snippet`, `onFeedbackReason`, `labels.citation(titles)`, `labels.feedbackReasons`.
  Thumbs-down shows reason chips; source cards are links; the "+N more" card is a button only with
  `onShowAllSources`. Hovering a source lights its citing chips; hovering a chip opens a popover.
- `ModelPicker`: `demo` / `demoModelId`, `choices` / `onChoiceChange`; option `choices`, `choicesLabel`,
  `defaultChoice`; model `optionLatency`; labels `dialog`, `trigger`, `option`, `summary`. The menu renders inside the
  component's root (so the theme reaches it).
- `VoiceSession`: `menu` (`VoiceSessionMenu`), `menuOpen` / `defaultMenuOpen` / `onMenuOpenChange`, `checked` /
  `onCheckedChange`, `onMenuAction`, `defaultBudgetMs` / `onBudgetChange`; stage `lightColor`; labels `session`,
  `stage`, `gapMs`, `budget`; `latencyBar` gets a third argument. **`budgetMs` is now a controlled prop**: pass
  `defaultBudgetMs` for the old uncontrolled behaviour. The waveform draws on a canvas; default status labels are
  capitalised; the settings button shows when `onSettings` or `menu` is given.
- `HandoffRelay`: `RelayAgent.model`, `.lightColor`; `openAgent` / `defaultOpenAgent` / `onOpenAgentChange` (agent
  card); new labels. Default copy follows the reference. `HandoffEvent.icon` marks should use `currentColor`. The root
  has no default `aria-label`.
- `DecisionLoop`: `classifier.details` (`LoopDetail[]`), `destination.lastDecision`, `openId` / `defaultOpenId` /
  `onOpenIdChange`, new labels. Defaults: keyword labels "If"/"And"/"Then"/"Else" (uppercased by CSS),
  `pauseLabel`/`playLabel` "Pause"/"Play", threshold buttons "Lower/Raise the threshold". The classifier lists options
  in the given order until it decides, then by score.
- `AgentSteering`: `intro` (opt-in entrance). The step timer starts 200 ms after mount.
- `ThinkingState`: the panel stays mounted and collapses with a height transition; a chevron shows its state.
- `AgentLedger`: entry `dependsOn` (undoing an entry undoes its dependents), `undoable`, `undone` / `defaultUndone` /
  `onUndoneChange`, `onEntryRedo`; labels `undoneCount`, `undone`, `redo`, `undoDependents`.
- `AgentIssueStack`: `IssueAgent.lightColor`, `IssueAgentGlyph.lightColor`; Cycle mode announces "1 of 6: …" in a live
  region.
- `ContextMap`: `ContextMapItem` updates take `duration` (ms); the treemap uses an area-weighted best split; tiles step
  toward their targets every 48 ms and are placed by transform.
- `CollaborationStream`: `selected` / `defaultSelected` / `onSelectedChange`, `mention` / `defaultMention` /
  `onMentionChange`, `onQuoteClick`, `onAttachmentClick`; `StreamAgent.model`, `StreamMessage.to`,
  `StreamAttachment.calls` / `.table`; new labels. The filter dims non-matching rows instead of removing them. Default
  `height` 580 → 636 px; rows sit under the toolbar. "@" opens an agent menu; tool calls and tables open a detail panel.
- `TokenFlow`: `selected` / `defaultSelected` / `onSelectedChange`, `lastRunCost`, `TokenFlowNode.colorLight`,
  `TokenFlowLink.ease`, new labels; `DotsMark` takes `color`, `colorLight`, `alpha`, `pulse`. Cards are buttons that
  open a details panel.
- `AgentOverlapMap`: `OverlapAgent.glyph` (`{ color, lightColor?, cells }`), `OverlapAgent.overlaps`,
  `selectedOverlap` / `defaultSelectedOverlap` / `onSelectedOverlapChange`, labels `agent`, `card`, `overlapList`;
  `labels.overlap` takes an optional third `detail` argument. Pills are buttons; one active model (hover, focus or
  selection) dims unrelated items. `inSyncIcon` defaults to a dimmed full glyph.
- `AgentRouter`: `RouterCell`; `cells` on agents, router and candidates (`router.color`); `onSendTo(requestId,
  request, targetId)`; new labels and reference defaults for `taskQueueOf`, `closeDetails`, `candidates`. Clicking the
  incoming card opens the routing panel, whose score rows route the request by hand.
- `PetriNet`: `selectedId` / `defaultSelectedId` / `onSelectedChange` (details dialog), `PetriAgent.dotAlpha`,
  `.tileAlpha`, `.accent`, `PetriTransition.start`, `.work`, `timing.lead`, labels `states`, `net`, `needs`, `gives`,
  `announce`; new type `PetriState`. Default status words changed (`starting` shows nothing, `finishing` reads
  "Starting"). Pause lets running steps finish and starts no new one.
- `ExtractionReview`: per-example `source` / `document` / `fields` (the demo restarts on example change),
  `onActiveFieldChange`, `onSaveFailure`, `scale`; provenance steps take `quote` (`icon` optional); new type
  `ExtractionCorrection`; new labels. `onReject` also opens the correction form.
- `PermissionRequest`: opt-in `resolvable`, `decision` / `defaultDecision` / `onDecisionChange`; labels `denied`,
  `deniedMeta`, `change`, `revoke`; `PermissionScope.grantedLabel`, `.grantedMeta`, `.grantedProgress`. With
  `resolvable`, Allow or Deny collapses the card to a one-row result with Revoke / Change.
- `BeliefTrail`: `startConcluded`, `timing.firstSettleMs`.
- `ParallelAttempts`: the demo clock ticks every 100 ms; the header total sums unrounded costs.
- `AgentStateMachine`: `pixelIcon`, `onTransitionSelect(id, transition)`; labels `notReached`, `transition`,
  `waitingTag`, `errorTag`, `finalTag`, `runEnds`; reworded defaults for `stateMachine`, `entered`, `current`,
  `transitionList`. State nodes and transition pills are buttons; a node opens a details popover.
- `TraceWaterfall`: `selectedSpan` / `defaultSelectedSpan` / `onSelectedSpanChange` (row click or Enter opens a details
  popover); `TraceSpan.tokensIn`, `.tokensOut`, `.input`, `.output`; new labels; `spansOf` defaults to the title.
  Keyboard: arrows move, Left/Right collapse and expand, Escape closes the details. The clock ticks every 64 ms.
- `DeepResearchProgress`: `question` (region name); `ResearchSource.iconFill`, `.quote`, `.highlight`; `foundCount` /
  `defaultFoundCount` / `onFoundCountChange`; `activeSource` / `defaultActiveSource` / `onActiveSourceChange` (source
  card on hover, focus or click, arrow-key roving); `closeMs`; new labels (`sectionsWritten` kept, unused). `pauseMs`
  is only the gap before the next source; defaults 1400/700 → 1700/384/650. The demo pauses while keyboard focus is
  inside; after Stop the button and clock give way to "Stopped"; the footer total defaults to the sources listed.
- `AgentLoop`: stage `glyph`, `model`, `role`, `toolLabels`; artifact `description`; `openItem` / `defaultOpenItem` /
  `onOpenItemChange`, `onFeedbackSelect`, `locale`, `formatNumber`; new labels; export `AgentLoopOpenItem`. Stages,
  feedback edges and artifacts open popovers; pending artifacts are no longer disabled (`onArtifactSelect` still fires
  only for produced ones). The progress bar is decorative: `stepProgress` is deprecated. The clock ticks every 120 ms.
- `Kbd`: tracking 0.02em, tabular numerals, 1.1em symbols, light-theme backgrounds; the xs cap uses white/5.
- `TokenForecast`: the marker card also opens on keyboard focus.
- `RunControls`: `steps?: RunStreamStep[]` (`{ at, chars }`) plays back a recorded stream, then continues at
  `charsPerSecond` and `pauses`. Defaults: `stoppedAt(0)` "Stopped before it answered", `hintIdle` "Enter sends, Shift
  Enter adds a line". The stopped notice counts only completed blocks.
- `Calendar`: `date` / `defaultDate` / `onDateChange`, `today`, `locale` (default "en"), `scrollToHour`,
  `selectedEventId` / `defaultSelectedEventId` / `onSelectedEventIdChange`, `CalendarEvent.joinProvider`, new labels.
  `title` and `days` are optional: without `days` the calendar is date-driven (Day with mini month and event details,
  Week, Month, Year; arrows and Today move by view; events placed by ISO `dayId`). `labels.calendarView` defaults to
  "View"; the root is an unlabelled `div` (was a labelled `section`); week events render a select button only with
  `onEventSelect`; narrow containers stack the view switcher and the Day panel.
- `ProjectCard`: `ProjectCardMember.lightColor`, `.lightTextColor`; `ProjectCardStatus.dotColor` (defaults per tone).
  The status picker follows the reference (dot, label, inset ring).
- `AgentPlan`: `intro`. Removing a step collapses the row at once (223 ms), `onStepsChange` fires at the click, and the
  scripted demo stops after a user edit.
- `AgentBoard`: `stepMs`, `travelMs` (default 1900), `initialApplied`, `animateIn` (opt-in entrance),
  `labels.announce` (live region).
- `AgentFleet`: types `FleetTask`, `FleetAgent.steps`, `.question`; `openId` / `defaultOpenId` / `onOpenChange` (task
  popover with question, Approve/Reject, Resolve), `onApprove`, `onReject`, `onResolve`; `expanded` /
  `defaultExpanded` / `onExpandedChange` (clicking the selected lead again hides its team); new labels; `subAgentsOf`
  defaults to "Sub-agents of X". Tool tiles are `aria-hidden` with a `title`.
- `DeepResearchProgress`: `deepSections` / `defaultDeepSections` / `onDeepSectionsChange`, `onDigDeeper(sectionId,
  section)`, `labels.digDeeper(section)`. A "Dig deeper" button shows on hover or focus of a section still being fed;
  clicking it restarts that section's pending step.
- `RepoMap`: `selectedAgent` / `defaultSelectedAgent` / `onSelectedAgentChange` (legend buttons highlight an agent),
  `RepoMapFile.path`, `labels.editingStatus`; the `changed`/`editing`/`conflictDescription` labels take a trailing
  `lines` argument; `labels.fileMap` is deprecated. Tiles are focusable images with a tooltip; click or Enter fires
  `onFileSelect`.
- `AgentRoadmap`: `selectedId` / `defaultSelectedId` / `onSelectedIdChange` (details popover per task),
  `onTaskAction(id, task)`, `viewStart`; task `agent`, `detail`, `now`, `history`, `callout`, `finishedAt`; statuses
  `off-track`, `needs-you`; new labels. **Breaking:** `labels.task` receives formatted dates ("Jul 31") instead of ISO,
  plus optional `agent` and `late`; `labels.roadmap` defaults to "" (no root aria-label); `weeks` is the timeline
  length; `at-risk` is orange; a full `AgentRoadmapLabels` object needs the two new status keys. The timeline scrolls
  sideways inside the card instead of scaling to fit.
- `AgentBranches`: `onAgentSelect(id, agent)`, labels `agentState`, `contextWindows`, type `BranchAgentState`;
  `tokensOf` defaults to "… tokens"; labels `elapsed`, `timeline`, `contextOf`, `notStarted` are kept but no longer
  rendered. Agent labels are buttons; hover or focus highlights that agent's lane.
- `CaseModel`: `openItemId` / `defaultOpenItemId` / `onOpenItemChange` (details popover; the run pauses while it is
  open), `onItemClick`, `leadIn`, `handoff`, `intro`, `CaseTask.glyph` (`CaseGlyph` with `lightColor`), popover and
  live-region labels; `labels.pending` and `labels.reached` are deprecated (unused).
- `AgentFlameGraph`: `selectedId` / `defaultSelectedId` / `onSelectedIdChange` (clicking a block opens a details
  popover), `playbackRate`, `FlameSpan.model`, `.tokensPerSecond`, `.costPerSecond`; new labels `search`, `failed`,
  `statusRunning`/`statusFailed`/`statusDone`, `total`, `self`, `details`; `plot` takes a crumb argument. Default copy
  follows the reference ("Size blocks by", "Time/Tokens/Cost", "Search blocks").
- `BreakdownChart`: `segmentTitle`; `selectedRow` / `defaultSelectedRow` / `onSelectedRowChange` (clicking a bar pins
  its breakdown popover); `hiddenSegments` / `defaultHiddenSegments` / `onHiddenSegmentsChange` (legend buttons, "Show
  all"); labels `bar`, `legend`, `showAll`; `labels.chart` goes to `aria-description`. **Behaviour change:**
  `onRowSelect` fires on a bar click; table rows are no longer focusable or clickable.
- `CriticalPath`: labels `criticalPath`, `subtitleStats`, `timeline`, `slackShort`, `onCriticalPath`; `spanTitle` takes
  optional `agent` and `status`; `CriticalPathAgent.lightColor`; edge type `"order"` (schedules and bounds slack, not
  listed). Clicking a block dims what it does not touch and opens a detail card. **Behaviour changes:** empty After /
  Unblocks rows are omitted (`labels.none` unused); Reset is disabled while nothing changed; resizing by keyboard uses
  arrow keys on the block instead of a `role=slider` handle; `modelLabel` shows only in the detail card.
- `ReviewCenter`: items take `risk`, `confidence`, `why`; content types `steps` (`ReviewStep`) and `facts`
  (`ReviewFact`, optional quote); diff line kind `hunk` with `number`; code tone `string`; labels `mediumRisk`, `row`,
  `unsureMark`; `filter` defaults to "Filter the queue"; `labels.reviewed` is deprecated (unused). `autoPlay` stops
  when the user picks a row or a filter.
- `AgentCrew`: `projects`, `project` / `defaultProject` / `onProjectChange`, `projectsOpen` / `defaultProjectsOpen` /
  `onProjectsOpenChange` (the title opens a Projects list), `CrewAgent.colorAlpha`, `.colorLight`; labels `agent`,
  `handedOff`, `projects`. `details` defaults to "X – details"; `contextUsed` is unused (context goes into each card's
  name); the detail panel opens below the card.
- `AgentOrgChart`: `OrgNode.glyph`, `.colorLight`, `.toolNames`; labels `personLabel`, `agentLabel`, `details`,
  `announce`. **Behaviour changes:** the "X asks →" row is gone, `onEscalationOpen` fires when an owner's card is
  activated while one of their agents is asking; the detail card has no × (closes on Esc, outside click or the card
  again), so `labels.close` is unused; the details open in a dialog inside the chart instead of a Radix popover.
- `DecisionTable`: column `width`; timing props `startMs`, `ruleMs`, `resultMs`; labels `region`, `ruleRow`,
  `checkingStatus`, `ruleMatched`, `checkAgain`; type `DecisionRuleState`; an animated pixel glyph when no `icon`.
  The case picker is buttons ("Check X again", `aria-pressed`), rows are named by result, a live status announces it.
  **Changed defaults:** `cellMs` 200 → 72; `labels.rulesTable` and `hitPolicy` follow the reference wording.
- `ScheduledRuns`: `agentFilter` / `defaultAgentFilter` / `onAgentFilterChange` (agent marks filter the view),
  `openTask` / `defaultOpenTask` / `onOpenTaskChange` (details popover; both pause the demo), `ScheduledTask.agentId`,
  `ScheduledTaskMetric.name`, popover labels. In Manual, click, Enter/Space or dragging a card into a session books it.
- `DateRangePicker`: labels `dialog`, `compareGroup`; the popover carries the trigger's `data-theme` / `data-style`
  (it is portalled). Presets are a listbox with roving focus; month grids show only the weeks a month spans.
  **Behaviour change:** `formatDateRange` returns a single date for a one-day range.
- `FallbackChain`: `requestDetails`, `responseDetails`, target `providerIcon`, `region`, `price`, `tickMs` (default 50),
  `openNode` / `defaultOpenNode` / `onOpenNodeChange` (popovers on the request node, cards and response node), new
  labels.
- `ContextWindow`: `busy` / `defaultBusy` / `onBusyChange` (an action with `busyLabel` turns busy when pressed),
  `animateIn`, `onAction` also receives the category; labels `action`, `share`, `busy`, `summary`. Row hover/focus
  highlights its cells; Files expands in place. The cell grid is `aria-hidden` and a screen-reader summary replaces its
  `role="img"` label.
- `FanOutGrid`: `timings` (`FanOutTaskTiming[]`, replay a recorded run), `taskSeconds`, `filter` / `defaultFilter` /
  `onFilterChange` ("Show only" buttons), `selectedTask` / `defaultSelectedTask` / `onSelectedTaskChange`, `labels`;
  the root takes HTML attributes. The progress bar is replaced by a focusable task grid (arrow keys move a cursor,
  Enter or click pins a task, a live region announces it) described by an "N of M done." line.
- `CompactBreakdown`: `autoPlay`, `autoPlayInterval`, `onItemClick(id, item)`, `BreakdownItem.lightColor`,
  `labels.share`; rows highlight on hover/focus and reorder with a 560 ms move.
- `RunWindow`: `entrance` (opt-in fade-in of the status line). **Behaviour change:** the countdown rounds up, and the
  status fades only when the run starts or finishes.
- `ColorPicker`: the trigger is named through `aria-labelledby` (same accessible name).
- `ToolCallsNetwork`: `tickMs`, `animateIn`, `sortBy` / `defaultSortBy` / `onSortByChange` (Name, Size, Time,
  Waterfall), `range` / `defaultRange` / `onRangeChange` (overview brush: drag, arrow keys, Escape resets); call `wait`,
  `code`; labels `filterCallsLabel`, `columnStatus`, `kinds`, `noMatches`, `clearFilters`; `row` takes a third info
  argument and `calls` an optional `total`; an empty state. The table is a treegrid and the tabs a radiogroup; default
  labels follow the reference copy.
- `TreeView`: `selectableFolders` (default false). `MemoryPanel`: label `usedInAnswers`.
- `ResponseStream`: `labels.answerStopped` (announced with the partial sentence when stopped).
- `Rating`: the star and thumbs pops are CSS (`ui-rating-pop`); the star uses the rounded shape.
- `ExperimentCard`: variant `visitors`, `confidence`; `locale`; labels `stats`, `ship`. Hovering or picking a row
  previews it in the footer. **Behaviour changes:** no row is picked by default; "Pick a winner" is text, and
  `onPickWinner` fires from the "Ship X" button shown once a row is picked; `autoPlay` steps the metrics from 2.9 s and
  stops when the user picks one.
- `Dropzone`: **changed default:** `labels.files` is "Uploads". File icons and tiles carry type colours by extension;
  the empty text moved into the footer.
- `AgentTrail`: keyboard focus on the running step is visible.
- `MeteringChart`: the section is named by its heading (`aria-labelledby`). `Pagination`: focus returns to the clicked
  page button after the re-render. `AutonomyDial`: rows move between groups with a CSS FLIP and keep the lock button's
  focus.
- `BillingSchedule`: `catalog`, `onAddProduct(product?)`, `discount` / `defaultDiscount` / `onDiscountChange`,
  `minimum` / `defaultMinimum` / `onMinimumChange` (opt-in via `newDiscount` / `newMinimum`); a calendar popover
  replaces the native date input; new calendar, discount and minimum labels; `labels.to` is deprecated.
- `Dialog`: `modal={false}` now renders (the scrim is the dialog element); scrim and panel motion are the dialog's own
  keyframes, with light values.
- `CitedAnswer`: other citations dim only while one is hovered; `labels.quoteFrom` defaults to "Quote from ".
- `TokenBudget`: `TokenBudgetModel.lightColor`, `.lightBarColor`. While live, a click on the chart shows the next run's
  tooltip at the pointer; the faded first bar is a left-edge mask.
- `Combobox`: the portalled list carries the field's `data-theme` / `data-style`.
- `HoverCard`: `passThrough` (the pointer passes through a pinned card except on its action); open state is
  controllable; pressing the trigger cancels a pending open; the card carries the trigger's `data-theme` / `data-style`.
- `DiffTimeline`: `finishOnHover`. A click keeps the probe where it was; the tooltip is `role=status`; the chart
  summary (`labels.chart`) is the group's `aria-description` and the svg is `aria-hidden`.
- `FilterMenu`: `role=group` sits on the collapsible wrapper.
- `AwaySummary`: `collapsible` (default false) with `collapsed` / `defaultCollapsed` / `onCollapsedChange` and labels
  `collapsedSummary`, `collapsedNeedsYou` ("Got it" folds the card into a pill). `PromptHistory`: item `colorLight`.
- `AgentSequence`: participant `workingPixels`, `lightColor`.
- `AgentCursors`: `costTick`, `onAddRow`, `CursorTable.title`, `.agents`, rich cells (`CursorTableCell` with tone);
  labels `absent`, `replyTo`, `addRow`, `unfollow`.
- `AgentLanes`: task `steps`, `question`; `openTaskId` / `defaultOpenTaskId` / `onOpenTaskIdChange` (clicking a bar
  opens a detail popover; a waiting task's popover has Reject / Approve), `onTaskDecision`; labels `taskMeta`,
  `pending`, `approve`, `reject`. The root renders the section plus a screen-reader status span; the card is ~2.5 px
  taller.
- `RunningNow`: `portal` (default true).
- `DecisionCard`: option rows take the hover look on keyboard focus.
- `FlowBuilder`: `selectedId` / `defaultSelectedId` / `onSelectedChange`, `stepTypes` + `onPickStep` (a "+" opens a step
  menu; `onAddStep` still fires), `onRemoveStep`, `onMoveStep` (Remove button; ↑↓, ⌫, Esc), `animateIn`; new labels.
  The canvas itself is no longer a tab stop (its cards are).
- `ContextMenu`, `DropdownMenu`: portalled content carries the trigger's `data-theme` / `data-style`; light values for
  the surface shadow and danger colour.
- `SourceMap`: `documents` (`SourceMapInput[]`), `documentIndex` / `defaultDocumentIndex` / `onDocumentIndexChange`
  (a pager while paused), labels `previousDocument`, `nextDocument`, `documentPosition`.
- `JudgeBracket`: `JudgeEntrant.fails`, `labels.fails`; the answer is focusable and scrolls past 72 px; hovering a match
  raises it and dims the others.
- `CommandMenu`: `runFeedback` (opt-in: the chosen row pulses and the footer shows a check and its label).
- `RerankList`: `questions` (`RerankQuestion`), `question` / `defaultQuestion` / `onQuestionChange` with a
  Previous/Next pager; `query` and `chunks` are optional when `questions` is set; labels `summary`,
  `previousQuestion`, `nextQuestion`, `questionOf`; `row` receives `rank` and `inPrompt`.
- `RewindBranches`: **behaviour change:** the clock rounds to the nearest second.
- `ChatComposer`: `size="small"` (82 %); `addMenu` + `onAddSelect`; `approvalOptions`, `approvalMode` /
  `defaultApprovalMode` / `onApprovalModeChange`, `onLearnMore`; `ComposerMode.icon`; `folders`, `folder` /
  `defaultFolder` / `onFolderChange`; `appsMenu` + `onAppSelect`; dictation bar (`recordable`, `recording` /
  `defaultRecording` / `onRecordingChange`, `transcript`, `levels`, `onRecordingUse`, `onRecordingDiscard`); types
  `ComposerMenuItem`, `ComposerApprovalOption`; new labels. `minHeight` is in rendered px. **Rendering changes in every
  user:** the surface and disabled send use theme tokens (light theme now applies); without a footer the section takes
  the surface colour and loses its inner ring; focus is a 2 px outline; the mode menu opens above its trigger,
  non-modal; sub-pixel shifts in tool labels and the right-hand group.
- `ApprovalGates`: `autoDecide`, `ApprovalGate.touches`, `DecidedGate.steps` / `.touches`, labels `beforeThis`,
  `touches`; `decisionAnnouncement` receives a third argument, `left`.
- `AgentFinder`: `FinderStat.format`; list view is a treegrid. **Behaviour change:** focusing a card or row selects it.
- `RateLimitPlanner`: `onRemoveRun`, `onEditRun` (row buttons on hover and focus), labels `removeRun`, `editRun`.
  **Behaviour change:** Spread out is always enabled and spreads every movable run.
- `Button`: `loadingLabel` (announced while loading). **Rendering changes:** `sm` is 27.5 px tall with 13.8 px text;
  `md` / `lg` text is 14.95 px; loading shows a turning SVG spinner and keeps the label in place at half colour with a
  sweep. Light-theme colours fixed in Button, IconButton, TextArea, FormField and SegmentedControl.
- `SegmentedControl`: `autoAdvanceDelay`.
- `FieldSelect`: **rendering change:** the chevron follows the reference (black at ~40 %), nearly invisible on dark
  fields (pending decision).
- `AgentConsensus`: rebuilt to the reference (vote dots in rows, Consensus badge, retracting lines, dissent path).
  **Changed default:** `labels.dissentingAgents` is "Dissent".
- `ModelRouter`: pulses come from a fixed pool (no DOM added while the demo runs); strategy, fallback and deploy no
  longer launch pulses; light values; a timer leak in the pulse loop is fixed.
- `DecisionTable`: `failMs` (default 280; from a failed cell's mark to the next rule) replaces `ruleMs`.
- `FallbackChain`: the header's time and cost are real screen-reader text again; while it plays on its own, the running
  bar leads the clock by one tick.
- `ToolCallsNetwork`: the Size sort ranks a running tool call last; the running bar clips itself during its sweep.
- `AgentStateMachine`: `labels.nowTag` (shown in the detail panel for the current state); the current node keeps its
  ring while hovered or open.
- `RunControls`: **behaviour change:** `stoppedAt(words)` counts the words of a partly written block ("Stopped at N
  words" instead of "Stopped before it answered"). Stop and Send are one button.
- `AgentLoop`: edge chips dim only while a stage is open or an edge is focused.
- `ProjectCard`: **behaviour change:** while collapsed, the status pill and member avatars ignore the mouse (a click
  there opens the card), as in the reference; keyboard is unchanged.
- `AgentPlan`: pressing a step stops the scripted moves.
- `CollaborationStream`: `CollabAgentGlyph` gains `full` and `inset`; `active` pulses its dots. **Changed defaults:**
  `labels.writing` "writing…", `labels.close` "Close preview"; message-body icon tiles inherit the text colour. The
  detail dialog follows the reference's layout; the composer shows a focus-visible outline.
- `ExtractionReview`: rows render the skeleton and value as direct children (no empty first frame).
- `AgentQueue`: jobs gain `id`, `app`, `attempt`, `maxAttempts`; `initialQueue` entries take `waited`; controllable
  job details (`selectedJob` / `defaultSelectedJob` / `onSelectedJobChange`) with new labels. **Behaviour changes:**
  removing a worker hands its job back to the queue; the waiting list shows 3 chips plus a tray; the worker stepper
  uses `aria-disabled` at its limits.
- `HandoffSwimlanes`: `SwimlaneStep.elapsed` and `formatElapsed` (elapsed chip on done tasks); edges draw in at mount;
  the step panel's Running chip is blue.
- New items: `AgentMailroom`, `BlockedOnYou`, `FeedbackMemory`, `ModelFit` and `ModelPull` (AI / Agents groups), each
  with controllable state, `labels` and an `Overview` story that mirrors the reference.
- `AppShell` / `AppShellScreen`: resizable sidebar and aside, rail toggle, overlay slot; controlled `sidebarCollapsed`,
  `workspaceMenuOpen`, `searchOpen`, `url`; `workspaceMenu`, `commandGroups`, `onUrlSubmit`; `ShellProgressCard`
  `animateIn`. **Changed default copy:** "Collapse sidebar", "Search…", "Close workspace", "Close {tab}". The promo
  dismiss control and the progress card are always buttons; the tab close button moved out of the tablist. Every
  screen built on the shell changes slightly (sidebar rows, search, user row, aside chrome).
