const DAY_MS = 24 * 60 * 60 * 1000;
const WORKDAY_START_HOUR = 8;
const WORKDAY_END_HOUR = 18;
const UI_STATE_STORAGE_KEY = "engineering-roadmap-ui-state-v1";
const TIMELINE_SCROLL_STORAGE_KEY = "engineering-roadmap-scroll-left-v1";
const MANAGER_TIMELINE_PARTICIPANT_PREFIX = "manager:";
const UNASSIGNED_TIMELINE_PARTICIPANT_PREFIX = "unassigned:";
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
];

const appState = {
  data: null,
  ui: {
    activeManagerId: null,
    selectedManagerIds: [],
    selectedEngineerIds: [],
    selectedInitiativeIds: [],
    selectedTypeIds: [],
    viewMode: "engineer",
    zoom: 12,
    showDatesInHeader: false,
    startDate: "",
    endDate: "",
    rowOrder: [],
    savedViewId: "",
    adminTab: "calendar"
  },
  localHistory: {
    undo: [],
    redo: []
  },
  selectedItemId: null,
  dragState: null,
  createState: null,
  createDialogContext: null,
  popoverContext: null,
  eventSource: null,
  suppressPopoverOpenUntil: 0
};

let todayMarkerTimerId = null;

const dom = {
  activeManagerSelect: document.querySelector("#active-manager-select"),
  toolbar: document.querySelector("#toolbar"),
  pickerRow: document.querySelector("#picker-row"),
  toggleToolbar: document.querySelector("#toggle-toolbar"),
  toggleFilters: document.querySelector("#toggle-filters"),
  viewModeSelect: document.querySelector("#view-mode-select"),
  startDateInput: document.querySelector("#start-date-input"),
  endDateInput: document.querySelector("#end-date-input"),
  zoomRange: document.querySelector("#zoom-range"),
  zoomIn: document.querySelector("#zoom-in"),
  zoomOut: document.querySelector("#zoom-out"),
  showDatesToggle: document.querySelector("#show-dates-toggle"),
  managerFilterList: document.querySelector("#manager-filter-list"),
  engineerFilterList: document.querySelector("#engineer-filter-list"),
  initiativeFilterList: document.querySelector("#initiative-filter-list"),
  typeFilterList: document.querySelector("#type-filter-list"),
  workspace: document.querySelector("#workspace"),
  adminBackdrop: document.querySelector("#admin-backdrop"),
  timelineBoard: document.querySelector("#timeline-board"),
  timelineShell: document.querySelector("#timeline-shell"),
  popover: document.querySelector("#popover"),
  syncStatus: document.querySelector("#sync-status"),
  liveStatus: document.querySelector("#live-status"),
  adminPanel: document.querySelector("#admin-panel"),
  toggleAdmin: document.querySelector("#toggle-admin"),
  closeAdmin: document.querySelector("#close-admin"),
  saveViewButton: document.querySelector("#save-view-button"),
  savedViewSelect: document.querySelector("#saved-view-select"),
  undoButton: document.querySelector("#undo-button"),
  redoButton: document.querySelector("#redo-button"),
  quarterStartMonth: document.querySelector("#quarter-start-month"),
  quarterBaseColor: document.querySelector("#quarter-base-color"),
  holidaysEditor: document.querySelector("#holidays-editor"),
  managersEditor: document.querySelector("#managers-editor"),
  engineersEditor: document.querySelector("#engineers-editor"),
  itemTypesEditor: document.querySelector("#item-types-editor"),
  adminTabCalendar: document.querySelector("#admin-tab-calendar"),
  adminTabPeople: document.querySelector("#admin-tab-people"),
  adminTabTypes: document.querySelector("#admin-tab-types"),
  adminTabSections: document.querySelectorAll("[data-admin-tab]"),
  addHolidayButton: document.querySelector("#add-holiday-button"),
  addManagerButton: document.querySelector("#add-manager-button"),
  addEngineerButton: document.querySelector("#add-engineer-button"),
  addItemTypeButton: document.querySelector("#add-item-type-button"),
  createItemButton: document.querySelector("#create-item-button"),
  createItemBackdrop: document.querySelector("#create-item-backdrop"),
  createItemDialog: document.querySelector("#create-item-dialog"),
  createItemClose: document.querySelector("#create-item-close"),
  createItemType: document.querySelector("#create-item-type"),
  createItemManager: document.querySelector("#create-item-manager"),
  createItemEngineer: document.querySelector("#create-item-engineer"),
  createItemInitiative: document.querySelector("#create-item-initiative"),
  createInitiativeSelectLabel: document.querySelector("#create-initiative-select-label"),
  createTitleLabel: document.querySelector("#create-title-label"),
  createItemTitle: document.querySelector("#create-item-title"),
  createItemStart: document.querySelector("#create-item-start"),
  createItemEnd: document.querySelector("#create-item-end"),
  createItemColor: document.querySelector("#create-item-color"),
  createItemSubmit: document.querySelector("#create-item-submit"),
  holidayDialogBackdrop: document.querySelector("#holiday-dialog-backdrop"),
  holidayDialog: document.querySelector("#holiday-dialog"),
  holidayDialogClose: document.querySelector("#holiday-dialog-close"),
  holidayDateInput: document.querySelector("#holiday-date-input"),
  holidayDialogSubmit: document.querySelector("#holiday-dialog-submit")
};

async function init() {
  populateMonthSelect();
  wireToolbar();
  wireAdmin();
  wireCreateDialog();
  wireGlobalKeys();
  wireTimelineScrollPersistence();
  await loadState();
  hydrateLocalUiState();
  connectEvents();
  render();
  startTodayMarkerClock();
}

function populateMonthSelect() {
  MONTHS.forEach((month, index) => {
    const option = document.createElement("option");
    option.value = String(index + 1);
    option.textContent = month;
    dom.quarterStartMonth.append(option);
  });
}

function wireToolbar() {
  dom.toggleToolbar.addEventListener("click", () => {
    dom.toolbar.classList.toggle("collapsed-section");
    syncSectionToggleLabels();
    persistLocalUiState();
  });

  dom.toggleFilters.addEventListener("click", () => {
    dom.pickerRow.classList.toggle("collapsed-section");
    syncSectionToggleLabels();
    persistLocalUiState();
  });

  dom.activeManagerSelect.addEventListener("change", () => {
    appState.ui.activeManagerId = dom.activeManagerSelect.value;
    if (!appState.ui.selectedManagerIds.includes(appState.ui.activeManagerId)) {
      appState.ui.selectedManagerIds = [appState.ui.activeManagerId, ...appState.ui.selectedManagerIds];
    }
    render();
  });

  dom.viewModeSelect.addEventListener("change", () => {
    appState.ui.viewMode = dom.viewModeSelect.value;
    render();
  });

  dom.startDateInput.addEventListener("change", () => {
    appState.ui.startDate = dom.startDateInput.value;
    render();
  });

  dom.endDateInput.addEventListener("change", () => {
    appState.ui.endDate = dom.endDateInput.value;
    render();
  });

  dom.zoomRange.addEventListener("input", () => {
    appState.ui.zoom = Number(dom.zoomRange.value);
    render();
  });

  dom.zoomIn.addEventListener("click", () => {
    appState.ui.zoom = Math.min(56, appState.ui.zoom + 2);
    render();
  });

  dom.zoomOut.addEventListener("click", () => {
    appState.ui.zoom = Math.max(4, appState.ui.zoom - 2);
    render();
  });

  dom.showDatesToggle.addEventListener("change", () => {
    appState.ui.showDatesInHeader = dom.showDatesToggle.checked;
    render();
  });

  dom.saveViewButton.addEventListener("click", async () => {
    const name = window.prompt("Name this view", currentViewNameSuggestion());
    if (!name) {
      return;
    }

    const existing = getCurrentSavedView();
    const view = {
      id: existing?.id || crypto.randomUUID(),
      ownerManagerId: appState.ui.activeManagerId,
      name,
      state: {
        ...serializeUiState(),
        savedViewId: undefined
      }
    };

    await runCommand(
      { type: "upsert_view", payload: { view } },
      null,
      false
    );
    appState.ui.savedViewId = view.id;
    render();
  });

  dom.savedViewSelect.addEventListener("change", () => {
    const view = appState.data.views.find((entry) => entry.id === dom.savedViewSelect.value);
    if (!view) {
      return;
    }
    applyViewState(view.state, view.id);
    render();
  });

  dom.undoButton.addEventListener("click", () => undoLastAction());
  dom.redoButton.addEventListener("click", () => redoLastAction());

  document.addEventListener("click", (event) => {
    if (dom.popover.classList.contains("hidden")) {
      return;
    }
    if (!dom.popover.contains(event.target) && !event.target.closest(".timeline-item")) {
      closePopover();
    }
  });
}

function wireCreateDialog() {
  dom.createItemButton.addEventListener("click", () => openCreateDialog());
  dom.createItemClose.addEventListener("click", closeCreateDialog);
  dom.createItemBackdrop.addEventListener("click", closeCreateDialog);
  dom.createItemManager.addEventListener("change", () => {
    syncCreateDialogEngineerOptions();
  });
  dom.createItemType.addEventListener("change", () => {
    syncCreateDialogEngineerOptions();
    syncCreateDialogInitiativeOptions();
    syncCreateDialogInitiativeMode();
    syncCreateDialogColor();
  });
  dom.createItemInitiative.addEventListener("change", () => {
    syncCreateDialogInitiativeMode();
  });
  dom.createItemEngineer.addEventListener("change", () => {
    syncCreateDialogInitiativeMode();
    syncCreateDialogColor();
  });
  dom.createItemSubmit.addEventListener("click", () => submitCreateDialog());
  dom.holidayDialogClose.addEventListener("click", closeHolidayDialog);
  dom.holidayDialogBackdrop.addEventListener("click", closeHolidayDialog);
  dom.holidayDialogSubmit.addEventListener("click", () => submitHolidayDialog());
}

function wireGlobalKeys() {
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || event.defaultPrevented) {
      return;
    }
    if (!dom.createItemDialog.classList.contains("hidden")) {
      closeCreateDialog();
      return;
    }
    if (!dom.holidayDialog.classList.contains("hidden")) {
      closeHolidayDialog();
      return;
    }
    if (!dom.popover.classList.contains("hidden")) {
      closePopover();
      return;
    }
    if (!dom.adminPanel.classList.contains("hidden")) {
      closeAdminPanel();
    }
  });
}

function wireAdmin() {
  dom.toggleAdmin.addEventListener("click", () => {
    dom.adminPanel.classList.toggle("hidden");
    syncWorkspaceLayout();
  });

  dom.closeAdmin.addEventListener("click", () => {
    closeAdminPanel();
  });

  dom.adminBackdrop.addEventListener("click", () => {
    closeAdminPanel();
  });

  dom.quarterStartMonth.addEventListener("change", async () => {
    await runCommand({
      type: "set_settings",
      payload: {
        settings: {
          quarterStartMonth: Number(dom.quarterStartMonth.value)
        }
      }
    }, null, false);
  });

  dom.quarterBaseColor.addEventListener("input", async () => {
    await runCommand({
      type: "set_settings",
      payload: {
        settings: {
          quarterBaseColor: dom.quarterBaseColor.value
        }
      }
    }, null, false);
  });

  dom.adminTabCalendar.addEventListener("click", () => setAdminTab("calendar"));
  dom.adminTabPeople.addEventListener("click", () => setAdminTab("people"));
  dom.adminTabTypes.addEventListener("click", () => setAdminTab("types"));

  dom.addHolidayButton.addEventListener("click", async () => {
    openHolidayDialog();
  });

  dom.addManagerButton.addEventListener("click", () => {
    const manager = {
      id: crypto.randomUUID(),
      name: "New Manager",
      color: randomPaletteColor()
    };
    runCommand({ type: "upsert_manager", payload: { manager } }, null, false);
  });

  dom.addEngineerButton.addEventListener("click", () => {
    const engineer = {
      id: crypto.randomUUID(),
      name: "New Engineer",
      color: randomPaletteColor(),
      managerId: appState.ui.activeManagerId
    };
    runCommand({ type: "upsert_engineer", payload: { engineer } }, null, false);
  });

  dom.addItemTypeButton.addEventListener("click", () => {
    const itemType = {
      id: crypto.randomUUID(),
      name: "Custom Type",
      color: randomPaletteColor(),
      height: 28,
      transparency: 0.9,
      kind: "range"
    };
    runCommand({ type: "upsert_item_type", payload: { itemType } }, null, false);
  });
}

async function loadState() {
  const response = await fetch("/api/state");
  const payload = await response.json();
  appState.data = payload.state;

  if (!appState.data.items.length) {
    const resetResponse = await fetch("/api/reset", { method: "POST" });
    const resetPayload = await resetResponse.json();
    appState.data = resetPayload.state;
  }

  if (!appState.ui.activeManagerId) {
    const fallbackManager = appState.data.managers[0];
    appState.ui.activeManagerId = fallbackManager?.id || "";
  }

  if (!appState.ui.selectedManagerIds.length && appState.ui.activeManagerId) {
    appState.ui.selectedManagerIds = [appState.ui.activeManagerId];
  }

  if (!appState.ui.startDate) {
    appState.ui.startDate = appState.data.settings.defaultViewStart;
  }

  if (!appState.ui.endDate) {
    appState.ui.endDate = appState.data.settings.defaultViewEnd;
  }

  const defaultView = appState.data.views.find((view) => view.ownerManagerId === appState.ui.activeManagerId)
    || appState.data.views[0];
  if (defaultView) {
    applyViewState(defaultView.state, defaultView.id, false);
  }
}

function connectEvents() {
  if (appState.eventSource) {
    appState.eventSource.close();
  }
  appState.eventSource = new EventSource("/api/events");
  appState.eventSource.addEventListener("connected", () => {
    dom.syncStatus.textContent = "Connected";
  });
  appState.eventSource.addEventListener("state", async () => {
    const response = await fetch("/api/state");
    const payload = await response.json();
    appState.data = payload.state;
    render(false);
  });
  appState.eventSource.addEventListener("reset", async () => {
    const response = await fetch("/api/state");
    const payload = await response.json();
    appState.data = payload.state;
    render(false);
  });
  appState.eventSource.onerror = () => {
    dom.syncStatus.textContent = "Reconnecting…";
  };
}

function render(syncInputs = true) {
  document.documentElement.style.setProperty("--day-width", `${appState.ui.zoom}px`);
  syncWorkspaceLayout();
  syncSectionToggleLabels();
  if (syncInputs) {
    syncToolbar();
  }
  renderFilters();
  renderAdminEditors();
  renderBoard();
  updateHistoryButtons();
  persistLocalUiState();
}

function wireTimelineScrollPersistence() {
  dom.timelineShell.addEventListener("scroll", () => {
    persistTimelineScrollPosition();
  });
}

function syncWorkspaceLayout() {
  const hidden = dom.adminPanel.classList.contains("hidden");
  dom.workspace.classList.toggle("admin-collapsed", hidden);
  dom.adminBackdrop.classList.toggle("hidden", hidden);
  dom.toggleAdmin.textContent = hidden ? "Edit Setup" : "Hide Setup";
  syncAdminTabs();
}

function syncSectionToggleLabels() {
  dom.toggleToolbar.textContent = dom.toolbar.classList.contains("collapsed-section") ? "Show Controls" : "Hide Controls";
  dom.toggleFilters.textContent = dom.pickerRow.classList.contains("collapsed-section") ? "Show Filters" : "Hide Filters";
}

function syncToolbar() {
  syncSelectOptions(dom.activeManagerSelect, appState.data.managers.map((manager) => ({
    value: manager.id,
    label: manager.name
  })), appState.ui.activeManagerId);

  dom.viewModeSelect.value = appState.ui.viewMode;
  dom.startDateInput.value = appState.ui.startDate;
  dom.endDateInput.value = appState.ui.endDate;
  dom.zoomRange.value = String(appState.ui.zoom);
  dom.showDatesToggle.checked = Boolean(appState.ui.showDatesInHeader);
  dom.quarterStartMonth.value = String(appState.data.settings.quarterStartMonth);
  dom.quarterBaseColor.value = appState.data.settings.quarterBaseColor;

  const views = getViewsForManager(appState.ui.activeManagerId);
  syncSelectOptions(dom.savedViewSelect, [{ value: "", label: "Unsaved current view" }, ...views.map((view) => ({
    value: view.id,
    label: view.name
  }))], appState.ui.savedViewId || "");
}

function renderFilters() {
  renderFilterPills(dom.managerFilterList, appState.data.managers, appState.ui.selectedManagerIds, (id) => {
    appState.ui.selectedManagerIds = toggleList(appState.ui.selectedManagerIds, id);
    if (!appState.ui.selectedManagerIds.length) {
      appState.ui.selectedManagerIds = [id];
    }
    render();
  });

  renderFilterPills(dom.engineerFilterList, getVisibleEngineerOptions(), appState.ui.selectedEngineerIds, (id) => {
    appState.ui.selectedEngineerIds = toggleList(appState.ui.selectedEngineerIds, id);
    render();
  });

  renderFilterPills(
    dom.initiativeFilterList,
    getVisibleInitiativeOptions(),
    appState.ui.selectedInitiativeIds,
    (entry) => {
      appState.ui.selectedInitiativeIds = toggleGroupedSelection(appState.ui.selectedInitiativeIds, entry.initiativeIds);
      render();
    },
    (entry) => entry.initiativeIds.some((id) => appState.ui.selectedInitiativeIds.includes(id))
  );

  renderFilterPills(dom.typeFilterList, getVisibleTypeOptions(), appState.ui.selectedTypeIds, (id) => {
    appState.ui.selectedTypeIds = toggleList(appState.ui.selectedTypeIds, id);
    render();
  });
}

function renderFilterPills(container, entries, selectedIds, onToggle, isSelected = (entry) => selectedIds.includes(entry.id)) {
  container.innerHTML = "";
  entries.forEach((entry) => {
    const active = isSelected(entry);
    const button = document.createElement("button");
    button.className = `filter-pill ${active ? "active" : ""}`;
    button.textContent = entry.name;
    button.style.setProperty("background", active ? entry.color || "#0ea5c6" : "");
    button.addEventListener("click", () => onToggle(entry.initiativeIds ? entry : entry.id));
    container.append(button);
  });
}

function renderAdminEditors() {
  renderHolidayEditor();

  renderEditorRows(dom.managersEditor, appState.data.managers, {
    className: "manager-row",
    headers: ["Name", "Color", "Show on timeline", "Delete"],
    columns: (manager) => [
      textInput(manager.name, async (value) => {
        await runCommand({ type: "upsert_manager", payload: { manager: { ...manager, name: value } } }, null, false);
      }),
      colorInput(manager.color, async (value) => {
        await runCommand({ type: "upsert_manager", payload: { manager: { ...manager, color: value } } }, null, false);
      }),
      checkboxInput(manager.showOnTimeline, async (value) => {
        await runCommand({ type: "upsert_manager", payload: { manager: { ...manager, showOnTimeline: value } } }, null, false);
      }),
      deleteButton(() => runCommand({ type: "delete_entity", payload: { collectionName: "managers", id: manager.id } }, null, false))
    ]
  });

  renderEditorRows(dom.engineersEditor, appState.data.engineers, {
    className: "engineer-row",
    headers: ["Name", "Manager", "Color", "Delete"],
    columns: (engineer) => [
      textInput(engineer.name, async (value) => {
        await runCommand({ type: "upsert_engineer", payload: { engineer: { ...engineer, name: value } } }, null, false);
      }),
      selectInput(appState.data.managers.map((manager) => ({ value: manager.id, label: manager.name })), getManagerIdForEngineer(engineer), async (value) => {
        await reassignEngineerManager(engineer, value);
      }),
      colorInput(engineer.color, async (value) => {
        await runCommand({ type: "upsert_engineer", payload: { engineer: { ...engineer, color: value } } }, null, false);
      }),
      deleteButton(() => runCommand({ type: "delete_entity", payload: { collectionName: "engineers", id: engineer.id } }, null, false))
    ]
  });

  renderEditorRows(dom.itemTypesEditor, appState.data.itemTypes, {
    className: "type-row",
    headers: ["Name", "Color", "Height", "Opacity", "Display", "Delete"],
    columns: (itemType) => [
      textInput(itemType.name, async (value) => {
        await runCommand({ type: "upsert_item_type", payload: { itemType: { ...itemType, name: value } } }, null, false);
      }),
      colorInput(itemType.color, async (value) => {
        await runCommand({ type: "upsert_item_type", payload: { itemType: { ...itemType, color: value } } }, null, false);
      }),
      numberInput(itemType.height, 18, 60, async (value) => {
        await runCommand({ type: "upsert_item_type", payload: { itemType: { ...itemType, height: Number(value) } } }, null, false);
      }),
      numberInput(itemType.transparency, 0.2, 1, async (value) => {
        await runCommand({ type: "upsert_item_type", payload: { itemType: { ...itemType, transparency: Number(value) } } }, null, false);
      }, 0.05),
      selectInput([
        { value: "range", label: "Date Range Bar" },
        { value: "point", label: "Single-date Marker" }
      ], itemType.kind, async (value) => {
        await runCommand({ type: "upsert_item_type", payload: { itemType: { ...itemType, kind: value } } }, null, false);
      }),
      deleteButton(() => runCommand({ type: "delete_entity", payload: { collectionName: "itemTypes", id: itemType.id } }, null, false))
    ]
  });
}

function renderHolidayEditor() {
  const holidays = normalizeHolidayDates(appState.data.settings.holidays || []);
  renderEditorRows(dom.holidaysEditor, holidays, {
    className: "holiday-row",
    headers: ["Date", "Delete"],
    columns: (holiday, index) => [
      dateInput(holiday, async (value) => {
        const next = [...holidays];
        next[index] = value;
        await updateHolidaySettings(next);
      }),
      deleteButton(async () => {
        const next = holidays.filter((_, holidayIndex) => holidayIndex !== index);
        await updateHolidaySettings(next);
      })
    ]
  });
}

function renderEditorRows(container, rows, config) {
  container.innerHTML = "";
  if (config.headers?.length) {
    const header = document.createElement("div");
    header.className = `editor-row editor-header ${config.className}`;
    config.headers.forEach((label) => {
      const cell = document.createElement("div");
      cell.className = "editor-header-cell";
      cell.textContent = label;
      header.append(cell);
    });
    container.append(header);
  }
  rows.forEach((row) => {
    const wrapper = document.createElement("div");
    wrapper.className = `editor-row ${config.className}`;
    config.columns(row).forEach((node) => {
      if (Array.isArray(node)) {
        node.forEach((child) => wrapper.append(child));
        return;
      }
      wrapper.append(node);
    });
    container.append(wrapper);
  });
}

function renderBoard() {
  const dates = enumerateDates(appState.ui.startDate, appState.ui.endDate);
  const model = buildBoardModel();
  const grid = document.createElement("div");
  grid.className = "timeline-grid";

  const header = document.createElement("div");
  header.className = "header-row";
  header.append(buildHeaderLeft());
  header.append(buildMonthHeader(dates));
  grid.append(header);

  model.sections.forEach((section) => {
    if (!isSingleManagerView()) {
      const sectionRow = document.createElement("div");
      sectionRow.className = "section-row";
      sectionRow.append(buildSectionLeft(section));
      sectionRow.append(buildSectionTrack());
      grid.append(sectionRow);
    }

    if (appState.ui.viewMode === "initiative") {
      section.initiatives.forEach((initiativeGroup) => {
        grid.append(buildInitiativeGroupRow(initiativeGroup, dates));
        initiativeGroup.rows.forEach((row) => {
          grid.append(buildTimelineRow(row, dates));
        });
      });
    } else {
      section.rows.forEach((row) => {
        grid.append(buildTimelineRow(row, dates));
      });
    }
  });

  const todayMarker = buildTodayMarker(dates);
  if (todayMarker) {
    grid.append(todayMarker.line, todayMarker.label);
  }

  dom.timelineBoard.innerHTML = "";
  dom.timelineBoard.append(grid);
  restoreTimelineScrollPosition();
  restoreSelectedItemHighlight();
}

function buildHeaderLeft() {
  const node = document.createElement("div");
  node.className = "header-left";
  node.textContent = "Timeline";
  return node;
}

function buildMonthHeader(dates) {
  const header = document.createElement("div");
  header.className = "month-header";
  const segments = splitIntoMonths(dates);

  segments.forEach((segment) => {
    const block = document.createElement("div");
    block.className = "month-block";
    block.style.gridColumn = `span ${segment.days.length}`;
    block.style.background = hexToRgba(quarterColor(segment.days[0]), 0.28);

    segment.days.forEach((day, index) => {
      const cell = document.createElement("div");
      cell.className = `month-day-cell ${isWeekend(day) ? "weekend" : ""} ${isHoliday(day) ? "holiday" : ""} ${
        day.getDate() === 1 ? "month-start" : ""
      }`;
      cell.style.left = `${index * appState.ui.zoom}px`;
      cell.style.width = `${appState.ui.zoom}px`;
      if (shouldShowHeaderDates()) {
        const dayLabel = document.createElement("span");
        dayLabel.className = "month-day-label";
        dayLabel.textContent = String(day.getDate());
        cell.append(dayLabel);
      }
      block.append(cell);
    });

    const label = document.createElement("span");
    label.className = "month-block-label";
    label.textContent = `${MONTHS[segment.days[0].getMonth()]}${segment.isQuarterStart ? ` - Q${segment.quarter}` : ""}`;
    block.append(label);
    header.append(block);
  });

  return header;
}

function buildSectionLeft(section) {
  const node = document.createElement("div");
  node.className = "section-left";
  if (isSingleManagerView()) {
    node.classList.add("single-manager");
    node.textContent = "";
    return node;
  }
  node.style.color = section.manager.color;
  node.textContent = section.manager.name;
  return node;
}

function buildInitiativeGroupLeft(group) {
  const node = document.createElement("div");
  node.className = "initiative-group-left";
  const displayColor = blendHexWithWhite(group.color || "#eef4ff", 0.24);
  node.textContent = group.title;
  node.style.color = contrastingTextColor(displayColor);
  node.style.background = displayColor;
  return node;
}

function buildInitiativeGroupRow(group, dates) {
  const row = document.createElement("div");
  row.className = "initiative-group-row";
  row.dataset.rowKey = group.key;
  const left = buildInitiativeGroupLeft(group);
  left.draggable = true;
  left.addEventListener("dragstart", (event) => {
    const dragPreview = createInitiativeGroupDragPreview(group);
    event.dataTransfer.setData("text/plain", group.key);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setDragImage(dragPreview, 20, 20);
    left.classList.add("dragging");
    document.body.classList.add("row-reorder-dragging");
    window.setTimeout(() => dragPreview.remove(), 0);
  });
  left.addEventListener("dragend", () => {
    left.classList.remove("dragging");
    document.body.classList.remove("row-reorder-dragging");
  });
  left.addEventListener("dragover", (event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  });
  left.addEventListener("drop", (event) => {
    event.preventDefault();
    const sourceKey = event.dataTransfer.getData("text/plain");
    if (sourceKey && sourceKey !== group.key) {
      reorderRows(sourceKey, group.key);
    }
  });
  const chipWrap = document.createElement("div");
  chipWrap.className = "row-chip-wrap initiative-group-chip";
  const handle = document.createElement("span");
  handle.className = "initiative-group-handle";
  handle.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.className = "initiative-group-label";
  label.textContent = group.title;
  chipWrap.append(handle, label);
  left.textContent = "";
  left.append(chipWrap);
  row.append(left);
  const track = buildSectionTrack(true);
  track.classList.add("initiative-group-track");
  track.style.width = `${dates.length * appState.ui.zoom}px`;
  track.style.background = hexToRgba(group.color || "#eef4ff", 0.14);
  row.append(track);
  return row;
}

function buildSectionTrack(isInitiative = false) {
  const node = document.createElement("div");
  node.className = "section-track";
  if (isInitiative) {
    node.style.background = "rgba(15, 23, 42, 0.03)";
  }
  return node;
}

function buildTimelineRow(row, dates) {
  const rowNode = document.createElement("div");
  rowNode.className = "timeline-row";
  rowNode.dataset.rowKey = row.key;
  rowNode.dataset.managerId = row.manager.id;
  rowNode.dataset.engineerId = row.engineer.id;
  rowNode.dataset.participantValue = row.engineer.id;
  rowNode.dataset.managerTimelineId = row.managerTimelineId || "";
  rowNode.dataset.unassignedManagerId = row.unassignedManagerId || "";
  rowNode.dataset.initiativeId = row.initiative?.id || "";

  const left = document.createElement("div");
  left.className = "row-left";
  if (appState.ui.viewMode !== "initiative") {
    left.draggable = true;
    left.addEventListener("dragstart", (event) => {
      const dragPreview = createRowDragPreview(row);
      event.dataTransfer.setData("text/plain", row.key);
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setDragImage(dragPreview, 20, 20);
      left.classList.add("dragging");
      document.body.classList.add("row-reorder-dragging");
      window.setTimeout(() => dragPreview.remove(), 0);
    });
    left.addEventListener("dragend", () => {
      left.classList.remove("dragging");
      document.body.classList.remove("row-reorder-dragging");
    });
    left.addEventListener("dragover", (event) => {
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
    });
    left.addEventListener("drop", (event) => {
      event.preventDefault();
      const sourceKey = event.dataTransfer.getData("text/plain");
      if (sourceKey && sourceKey !== row.key) {
        reorderRows(sourceKey, row.key);
      }
    });
  }

  const chipWrap = document.createElement("div");
  chipWrap.className = "row-chip-wrap";
  const chip = document.createElement("span");
  chip.className = "engineer-chip";
  chip.textContent = row.engineer.name;
  chip.style.color = row.engineer.color;
  if (appState.ui.viewMode !== "initiative") {
    const handle = document.createElement("span");
    handle.className = "row-reorder-handle";
    handle.setAttribute("aria-hidden", "true");
    chipWrap.append(handle);
  }
  chipWrap.append(chip);
  left.append(chipWrap);

  const hint = document.createElement("small");
  if (appState.ui.viewMode === "initiative") {
    hint.textContent = isSingleManagerView() ? "" : row.manager.name;
  } else {
    hint.textContent = isSingleManagerView() ? "" : row.manager.name;
  }
  if (!hint.textContent) {
    hint.classList.add("is-muted-hidden");
  }
  left.append(hint);

  const track = document.createElement("div");
  track.className = "row-track";
  track.dataset.rowKey = row.key;
  track.style.width = `${dates.length * appState.ui.zoom}px`;
  track.append(buildDayBackground(dates));

  const rowLine = document.createElement("div");
  rowLine.className = "row-line";
  rowLine.style.background = row.engineer.color;
  track.append(rowLine);

  track.addEventListener("pointerdown", (event) => startCreateInteraction(event, row, track, dates));

  row.items.forEach((item) => {
    const itemNode = buildItemNode(item, row, dates);
    track.append(itemNode);
  });

  rowNode.append(left, track);
  return rowNode;
}

function createRowDragPreview(row) {
  const preview = document.createElement("div");
  preview.className = "row-drag-preview";
  preview.innerHTML = `
    <span class="row-reorder-handle" aria-hidden="true"></span>
    <span class="engineer-chip">${escapeHtml(row.engineer.name)}</span>
  `;
  const chip = preview.querySelector(".engineer-chip");
  chip.style.color = row.engineer.color;
  document.body.append(preview);
  return preview;
}

function createInitiativeGroupDragPreview(group) {
  const preview = document.createElement("div");
  preview.className = "row-drag-preview";
  preview.innerHTML = `
    <span class="initiative-group-handle" aria-hidden="true"></span>
    <span class="initiative-group-label">${escapeHtml(group.title)}</span>
  `;
  document.body.append(preview);
  return preview;
}

function buildDayBackground(dates) {
  const layer = document.createElement("div");
  layer.className = "day-background";
  dates.forEach((date, index) => {
    const cell = document.createElement("div");
    cell.className = `day-cell ${isWeekend(date) ? "weekend" : ""} ${isHoliday(date) ? "holiday" : ""} ${
      date.getDate() === 1 ? "month-start" : ""
    }`;
    cell.style.left = `${index * appState.ui.zoom}px`;
    cell.style.width = `${appState.ui.zoom}px`;
    layer.append(cell);
  });
  return layer;
}

function buildItemNode(item, row, dates) {
  const type = getItemType(item.typeId);
  const initiative = getInitiative(item.initiativeId);
  const readOnly = item.managerId !== appState.ui.activeManagerId;
  const isPoint = type.kind === "point";
  const itemColor = getItemColor(item, row.engineer);
  const node = document.createElement("div");
  node.className = `timeline-item ${isPoint ? "is-point" : ""} ${readOnly ? "read-only" : ""}`;
  if (type.id === "type-initiative") {
    node.classList.add("initiative-bar");
  } else {
    node.classList.add("secondary-pill");
  }
  node.dataset.itemId = item.id;
  node.style.zIndex = String(getRenderZIndex(item));

  const laneCenter = 39;
  const top = Math.max(6, laneCenter - type.height / 2);
  node.style.top = `${top}px`;
  node.style.height = `${type.height}px`;

  if (isPoint) {
    const x = dateIndex(dates, item.startDate) * appState.ui.zoom + appState.ui.zoom / 2;
    node.style.left = `${x - 16}px`;
    node.style.top = "18px";
    node.style.width = "32px";
    node.style.height = "42px";
    const marker = document.createElement("div");
    marker.className = "point-marker";
    marker.style.background = itemColor;
    const tooltip = document.createElement("div");
    tooltip.className = "point-tooltip";
    if (!readOnly) {
      tooltip.type = "button";
      tooltip.classList.add("point-action-chip");
      tooltip.innerHTML = `
        <span class="point-chip-label">${escapeHtml(item.title || type.name)}</span>
        <span class="point-chip-icon" aria-hidden="true">✎</span>
      `;
      tooltip.title = "Edit item";
      tooltip.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        event.stopPropagation();
      });
      tooltip.addEventListener("click", (event) => {
        event.stopPropagation();
        openItemPopover(item, initiative, row, node);
      });
    } else {
      tooltip.textContent = item.title || type.name;
    }
    const pointDate = document.createElement("div");
    pointDate.className = "point-date";
    pointDate.textContent = formatCompactDate(item.startDate);
    node.append(marker, tooltip, pointDate);
  } else {
    const startIndex = dateIndex(dates, item.startDate);
    const endIndex = dateIndex(dates, item.endDate || item.startDate);
    const visibleStartIndex = clamp(startIndex, 0, dates.length - 1);
    const visibleEndIndex = clamp(endIndex, 0, dates.length - 1);
    const width = Math.max(appState.ui.zoom, (visibleEndIndex - visibleStartIndex + 1) * appState.ui.zoom - 6);
    const fillColor = hexToRgba(itemColor, type.transparency ?? 1);
    const displayColor = blendHexWithWhite(itemColor, type.transparency ?? 1);
    node.style.left = `${visibleStartIndex * appState.ui.zoom + 3}px`;
    node.style.width = `${width}px`;
    node.style.background = fillColor;
    node.style.setProperty("--item-fill", fillColor);
    node.style.setProperty("--item-solid-fill", displayColor);
    node.style.opacity = "1";
    node.style.color = contrastingTextColor(displayColor);

    if (type.id === "type-initiative") {
      const tabLabel = document.createElement("span");
      tabLabel.className = "initiative-tab-label";
      tabLabel.textContent = appState.ui.viewMode === "initiative" ? row.engineer.name : item.title;
      node.append(tabLabel);
    } else {
      const label = document.createElement("span");
      label.className = "item-label";
      label.textContent = item.title;
      node.append(label);
    }

    const startLabel = document.createElement("span");
    startLabel.className = "item-date-label start";
    startLabel.textContent = formatCompactDate(item.startDate);
    const endLabel = document.createElement("span");
    endLabel.className = "item-date-label end";
    endLabel.textContent = formatCompactDate(item.endDate || item.startDate);
    node.classList.add("has-edge-dates");
    if (width < 168) {
      node.classList.add("compact-edge-dates");
    }
    if (width < 126) {
      node.classList.add("dates-only");
    }
    node.append(startLabel, endLabel);

    if (!readOnly) {
      const editButton = document.createElement("button");
      editButton.className = "item-edit-button";
      editButton.type = "button";
      editButton.textContent = "✎";
      editButton.title = "Edit item";
      editButton.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        event.stopPropagation();
      });
      editButton.addEventListener("click", (event) => {
        event.stopPropagation();
        openItemPopover(item, initiative, row, node);
      });
      node.append(editButton);
    }

    if (!readOnly) {
      const leftHandle = document.createElement("div");
      leftHandle.className = "item-handle left";
      leftHandle.dataset.handle = "left";
      leftHandle.style.background = type.color;
      leftHandle.style.borderColor = type.color;
      node.append(leftHandle);

      const rightHandle = document.createElement("div");
      rightHandle.className = "item-handle right";
      rightHandle.dataset.handle = "right";
      rightHandle.style.background = type.color;
      rightHandle.style.borderColor = type.color;
      node.append(rightHandle);
    }
  }

  node.addEventListener("click", (event) => {
    event.stopPropagation();
    if (Date.now() < appState.suppressPopoverOpenUntil) {
      return;
    }
    if (event.metaKey) {
      return;
    }
    openItemPopover(item, initiative, row, node);
  });

  if (!readOnly) {
    node.addEventListener("pointerdown", (event) => startItemDrag(event, item, row, node, dates));
  }
  return node;
}

function currentTodayMarkerState() {
  const now = new Date();
  const start = parseDate(appState.ui.startDate);
  const end = parseDate(appState.ui.endDate);
  const endExclusive = addDays(end, 1);
  if (now < start || now >= endExclusive) {
    return null;
  }

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const elapsedDays = differenceInDays(start, startOfToday) + workdayProgress(now);
  const left = varLeftWidth() + elapsedDays * appState.ui.zoom;

  return {
    left,
    label: `TODAY ${MONTHS[now.getMonth()].slice(0, 3)} ${now.getDate()}`,
    singleManager: isSingleManagerView()
  };
}

function workdayProgress(now) {
  const minutes = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const workdayStartMinutes = WORKDAY_START_HOUR * 60;
  const workdayEndMinutes = WORKDAY_END_HOUR * 60;
  const workdayDuration = Math.max(1, workdayEndMinutes - workdayStartMinutes);
  return clamp((minutes - workdayStartMinutes) / workdayDuration, 0, 1);
}

function buildTodayMarker() {
  const state = currentTodayMarkerState();
  if (!state) {
    return null;
  }

  const line = document.createElement("div");
  line.className = "today-line";
  if (state.singleManager) {
    line.classList.add("single-manager");
  }
  line.style.left = `${state.left}px`;

  const label = document.createElement("div");
  label.className = "today-label";
  label.textContent = state.label;
  label.style.left = `${state.left}px`;

  return { line, label };
}

function syncTodayMarker() {
  const grid = dom.timelineBoard.querySelector(".timeline-grid");
  if (!grid) {
    return;
  }
  const state = currentTodayMarkerState();
  const existingLine = grid.querySelector(".today-line");
  const existingLabel = grid.querySelector(".today-label");

  if (!state) {
    existingLine?.remove();
    existingLabel?.remove();
    return;
  }

  const line = existingLine || document.createElement("div");
  line.className = "today-line";
  if (state.singleManager) {
    line.classList.add("single-manager");
  }
  line.style.left = `${state.left}px`;

  const label = existingLabel || document.createElement("div");
  label.className = "today-label";
  label.textContent = state.label;
  label.style.left = `${state.left}px`;

  if (!existingLine) {
    grid.append(line);
  }
  if (!existingLabel) {
    grid.append(label);
  }
}

function scheduleTodayMarkerTick() {
  window.clearTimeout(todayMarkerTimerId);
  const now = new Date();
  const delay = (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50;
  todayMarkerTimerId = window.setTimeout(() => {
    syncTodayMarker();
    scheduleTodayMarkerTick();
  }, Math.max(1000, delay));
}

function startTodayMarkerClock() {
  if (todayMarkerTimerId !== null) {
    return;
  }
  const refreshTodayMarker = () => syncTodayMarker();
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      refreshTodayMarker();
      scheduleTodayMarkerTick();
    }
  });
  window.addEventListener("focus", () => {
    refreshTodayMarker();
    scheduleTodayMarkerTick();
  });
  refreshTodayMarker();
  scheduleTodayMarkerTick();
}

function buildBoardModel() {
  const sections = [];
  const selectedManagerIds = appState.ui.selectedManagerIds.length
    ? appState.ui.selectedManagerIds
    : appState.data.managers.map((manager) => manager.id);

  selectedManagerIds.forEach((managerId) => {
    const manager = getManager(managerId);
    if (!manager) {
      return;
    }

    if (appState.ui.viewMode === "initiative") {
      const initiatives = getInitiativeGroupsForManager(manager);
      sections.push({ manager, initiatives });
    } else {
      sections.push({ manager, rows: getRowsForManager(manager) });
    }
  });

  return { sections };
}

function getRowsForManager(manager) {
  const rows = getTimelineParticipantsForManager(manager.id, { includeUnassigned: true })
    .filter(matchesEngineerFilter)
    .flatMap((participant) => {
      const items = getFilteredItems().filter((item) => (
        item.managerId === manager.id
        && itemTargetsParticipant(item, participant)
      ));
      if (!items.length) {
        return [];
      }
      if (participant.kind === "unassigned") {
        return buildUnassignedRowsForManager(manager, participant, items);
      }
      return [{
        key: `${manager.id}::${participant.id}`,
        manager,
        engineer: participant,
        managerTimelineId: participant.kind === "manager" ? participant.managerTimelineId : "",
        unassignedManagerId: participant.kind === "unassigned" ? participant.unassignedManagerId : "",
        initiative: null,
        items: sortItemsForDisplay(items)
      }];
    })
    .filter(Boolean);

  return applyRowOrder(rows);
}

function buildUnassignedRowsForManager(manager, participant, items) {
  const groupedItems = new Map();
  items.forEach((item) => {
    const key = item.initiativeId || item.id;
    if (!groupedItems.has(key)) {
      groupedItems.set(key, []);
    }
    groupedItems.get(key).push(item);
  });

  return [...groupedItems.entries()]
    .sort((left, right) => compareDateStrings(left[1][0].startDate, right[1][0].startDate))
    .map(([groupKey, groupItems]) => ({
      key: `${manager.id}::${participant.id}::${groupKey}`,
      manager,
      engineer: participant,
      managerTimelineId: "",
      unassignedManagerId: participant.unassignedManagerId,
      initiative: groupItems[0].initiativeId ? getInitiative(groupItems[0].initiativeId) : null,
      items: sortItemsForDisplay(groupItems)
    }));
}

function getRowsForInitiative(manager, initiative) {
  return getTimelineParticipantsForManager(manager.id, { includeUnassigned: true })
    .filter(matchesEngineerFilter)
    .map((participant) => {
      const allParticipantItems = getFilteredItems().filter((item) => (
        item.managerId === manager.id
        && itemTargetsParticipant(item, participant)
      ));
      const initiativeItems = allParticipantItems.filter((item) => item.initiativeId === initiative.id);
      if (!initiativeItems.length) {
        return null;
      }
      const supportItems = allParticipantItems.filter((item) => !item.initiativeId && item.typeId !== "type-initiative");
      return {
        key: `${manager.id}::${initiative.id}::${participant.id}`,
        manager,
        initiative,
        engineer: participant,
        managerTimelineId: participant.kind === "manager" ? participant.managerTimelineId : "",
        unassignedManagerId: participant.kind === "unassigned" ? participant.unassignedManagerId : "",
        items: sortItemsForDisplay([...initiativeItems, ...supportItems])
      };
    })
    .filter(Boolean);
}

function getInitiativeGroupsForManager(manager) {
  const grouped = new Map();
  getFilteredItems()
    .filter((item) => item.managerId === manager.id && item.initiativeId && item.typeId === "type-initiative")
    .forEach((item) => {
      const title = getInitiativeGroupTitle(item);
      if (!title) {
        return;
      }
      const key = normalizeInitiativeGroupKey(title);
      if (!grouped.has(key)) {
        const initiative = getInitiative(item.initiativeId);
        grouped.set(key, {
          key,
          title,
          color: initiative?.color || item.color || "#eef4ff",
          initiativeIds: new Set(),
          rows: []
        });
      }
      grouped.get(key).initiativeIds.add(item.initiativeId);
    });

  grouped.forEach((group) => {
    const initiativeIdSet = group.initiativeIds;
    group.rows = getTimelineParticipantsForManager(manager.id, { includeUnassigned: true })
      .filter(matchesEngineerFilter)
      .map((participant) => {
        const allParticipantItems = getFilteredItems().filter((item) => (
          item.managerId === manager.id
          && itemTargetsParticipant(item, participant)
        ));
        const initiativeItems = allParticipantItems.filter((item) => (
          initiativeIdSet.has(item.initiativeId)
          || (item.typeId === "type-initiative" && normalizeInitiativeGroupKey(getInitiativeGroupTitle(item)) === group.key)
        ));
        if (!initiativeItems.length) {
          return null;
        }
        const supportItems = allParticipantItems.filter((item) => !item.initiativeId && item.typeId !== "type-initiative");
        return {
          key: `${manager.id}::${group.key}::${participant.id}`,
          manager,
          initiative: getInitiative(initiativeItems[0].initiativeId) || null,
          engineer: participant,
          managerTimelineId: participant.kind === "manager" ? participant.managerTimelineId : "",
          unassignedManagerId: participant.kind === "unassigned" ? participant.unassignedManagerId : "",
          items: sortItemsForDisplay([...initiativeItems, ...supportItems])
        };
      })
      .filter(Boolean);
    group.color = group.rows[0]?.engineer?.color || group.color;
  });

  return applyInitiativeGroupOrder(
    [...grouped.values()]
      .filter((group) => group.rows.length)
      .sort((left, right) => left.title.localeCompare(right.title))
  );
}

function getInitiativeGroupTitle(item) {
  if (!item?.initiativeId) {
    return "";
  }
  return getInitiative(item.initiativeId)?.name || item.title || "";
}

function normalizeInitiativeGroupKey(value) {
  return String(value || "").trim().toLowerCase();
}

function sanitizeSelectedTypeIds(typeIds) {
  return Array.isArray(typeIds) ? typeIds.filter((id) => id !== "type-initiative") : [];
}

function toggleGroupedSelection(selectedIds, groupIds) {
  const selected = new Set(selectedIds);
  const allSelected = groupIds.every((id) => selected.has(id));
  if (allSelected) {
    groupIds.forEach((id) => selected.delete(id));
  } else {
    groupIds.forEach((id) => selected.add(id));
  }
  return [...selected];
}

function initiativeMatchesSelectedTypeContext(item) {
  if (!appState.ui.selectedTypeIds.length || item.typeId !== "type-initiative") {
    return true;
  }
  const participantValue = getTimelineParticipantValueForItem(item);
  return appState.data.items.some((candidate) => (
    candidate.id !== item.id
    && candidate.managerId === item.managerId
    && getTimelineParticipantValueForItem(candidate) === participantValue
    && appState.ui.selectedTypeIds.includes(candidate.typeId)
    && intersectsRange(candidate.startDate, candidate.endDate || candidate.startDate, appState.ui.startDate, appState.ui.endDate)
    && (!appState.ui.selectedManagerIds.length || appState.ui.selectedManagerIds.includes(candidate.managerId))
    && (!appState.ui.selectedEngineerIds.length || appState.ui.selectedEngineerIds.includes(participantValue))
  ));
}

function rowMatchesSelectedInitiativeContext(item) {
  if (!appState.ui.selectedInitiativeIds.length) {
    return true;
  }
  if (appState.ui.selectedInitiativeIds.includes(item.initiativeId)) {
    return true;
  }
  const participantValue = getTimelineParticipantValueForItem(item);
  return appState.data.items.some((candidate) => (
    candidate.managerId === item.managerId
    && getTimelineParticipantValueForItem(candidate) === participantValue
    && appState.ui.selectedInitiativeIds.includes(candidate.initiativeId)
    && intersectsRange(candidate.startDate, candidate.endDate || candidate.startDate, appState.ui.startDate, appState.ui.endDate)
    && (!appState.ui.selectedManagerIds.length || appState.ui.selectedManagerIds.includes(candidate.managerId))
    && (!appState.ui.selectedEngineerIds.length || appState.ui.selectedEngineerIds.includes(participantValue))
  ));
}

function getFilteredItems(options = {}) {
  const { ignoreInitiativeFilter = false } = options;
  return appState.data.items.filter((item) => {
    const managerMatch = appState.ui.selectedManagerIds.length ? appState.ui.selectedManagerIds.includes(item.managerId) : true;
    const participantId = getTimelineParticipantValueForItem(item);
    const engineerMatch = appState.ui.selectedEngineerIds.length ? appState.ui.selectedEngineerIds.includes(participantId) : true;
    const initiativeMatch = ignoreInitiativeFilter ? true : rowMatchesSelectedInitiativeContext(item);
    const typeMatch = !appState.ui.selectedTypeIds.length
      ? true
      : item.typeId === "type-initiative"
        ? initiativeMatchesSelectedTypeContext(item)
        : appState.ui.selectedTypeIds.includes(item.typeId);
    const rangeMatch = intersectsRange(item.startDate, item.endDate || item.startDate, appState.ui.startDate, appState.ui.endDate);
    return managerMatch && engineerMatch && initiativeMatch && typeMatch && rangeMatch;
  });
}

function sortItemsForDisplay(items) {
  return [...items].sort((left, right) => {
    const leftType = getItemType(left.typeId);
    const rightType = getItemType(right.typeId);
    const zDelta = getRenderZIndex(left) - getRenderZIndex(right);
    if (zDelta !== 0) {
      return zDelta;
    }
    return (leftType.height || 0) - (rightType.height || 0);
  });
}

function getRenderZIndex(item) {
  return item.typeId === "type-initiative"
    ? 1
    : Math.max(2, item.zIndex || 2);
}

function applyRowOrder(rows) {
  if (!appState.ui.rowOrder.length) {
    return rows;
  }
  const orderMap = new Map(appState.ui.rowOrder.map((key, index) => [key, index]));
  return [...rows].sort((a, b) => {
    const aIndex = orderMap.has(a.key) ? orderMap.get(a.key) : Number.MAX_SAFE_INTEGER;
    const bIndex = orderMap.has(b.key) ? orderMap.get(b.key) : Number.MAX_SAFE_INTEGER;
    if (aIndex !== bIndex) {
      return aIndex - bIndex;
    }
    return a.engineer.name.localeCompare(b.engineer.name);
  });
}

function applyInitiativeGroupOrder(groups) {
  if (!appState.ui.rowOrder.length) {
    return groups;
  }
  const orderMap = new Map(appState.ui.rowOrder.map((key, index) => [key, index]));
  return [...groups].sort((a, b) => {
    const aIndex = orderMap.has(a.key) ? orderMap.get(a.key) : Number.MAX_SAFE_INTEGER;
    const bIndex = orderMap.has(b.key) ? orderMap.get(b.key) : Number.MAX_SAFE_INTEGER;
    if (aIndex !== bIndex) {
      return aIndex - bIndex;
    }
    return a.title.localeCompare(b.title);
  });
}

function reorderRows(sourceKey, targetKey) {
  const order = [...appState.ui.rowOrder];
  const normalized = uniqueRowOrder(order, buildBoardModel());
  const sourceIndex = normalized.indexOf(sourceKey);
  const targetIndex = normalized.indexOf(targetKey);
  if (sourceIndex < 0 || targetIndex < 0) {
    return;
  }
  normalized.splice(sourceIndex, 1);
  normalized.splice(targetIndex, 0, sourceKey);
  appState.ui.rowOrder = normalized;
  render();
}

function uniqueRowOrder(currentOrder, model) {
  const allKeys = [];
  model.sections.forEach((section) => {
    if (appState.ui.viewMode === "initiative") {
      section.initiatives.forEach((initiative) => {
        allKeys.push(initiative.key);
      });
    } else {
      section.rows.forEach((row) => allKeys.push(row.key));
    }
  });
  const filtered = currentOrder.filter((key) => allKeys.includes(key));
  allKeys.forEach((key) => {
    if (!filtered.includes(key)) {
      filtered.push(key);
    }
  });
  return filtered;
}

function startCreateInteraction(event, row, track, dates) {
  if (event.target.closest(".timeline-item") || event.target.closest(".item-handle")) {
    return;
  }
  if (event.button !== 0) {
    return;
  }
  if (row.manager.id !== appState.ui.activeManagerId) {
    return;
  }
  beginCreateInteraction(event, row, track, dates);
}

function beginCreateInteraction(event, row, track, dates, options = {}) {
  appState.suppressPopoverOpenUntil = Date.now() + 1000;
  const rect = track.getBoundingClientRect();
  const startIndex = clamp(Math.floor((event.clientX - rect.left) / appState.ui.zoom), 0, dates.length - 1);
  const preview = document.createElement("div");
  preview.className = "range-preview";
  preview.style.top = "18px";
  preview.style.height = "42px";
  track.append(preview);

  appState.createState = { row, track, dates, startIndex, currentIndex: startIndex, preview, options };
  updateCreatePreview();

  const onMove = (moveEvent) => {
    const currentIndex = clamp(Math.floor((moveEvent.clientX - rect.left) / appState.ui.zoom), 0, dates.length - 1);
    appState.createState.currentIndex = currentIndex;
    updateCreatePreview();
  };

  const onUp = async (upEvent) => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    const state = appState.createState;
    appState.createState = null;
    state.preview.remove();
    const [startIndexSorted, endIndexSorted] = [state.startIndex, state.currentIndex].sort((a, b) => a - b);
    const startDate = formatDate(state.dates[startIndexSorted]);
    const endDate = formatDate(state.dates[endIndexSorted]);
    appState.suppressPopoverOpenUntil = Date.now() + 1000;
    const defaultTypeId = state.options.typeId
      || (state.options.initiativeId ? getDefaultSecondaryTypeId() : "type-initiative");
    openCreateDialog({
      managerId: row.manager.id,
      participantValue: row.engineer.id,
      startDate,
      endDate,
      typeId: defaultTypeId,
      initiativeId: state.options.initiativeId || row.initiative?.id || ""
    });
  };

  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
}

function updateCreatePreview() {
  const { preview, startIndex, currentIndex } = appState.createState;
  const left = Math.min(startIndex, currentIndex);
  const right = Math.max(startIndex, currentIndex);
  preview.style.left = `${left * appState.ui.zoom + 3}px`;
  preview.style.width = `${(right - left + 1) * appState.ui.zoom - 6}px`;
}

function startItemDrag(event, item, row, node, dates) {
  if (event.button !== 0) {
    return;
  }
  if (event.metaKey && item.typeId === "type-initiative" && !event.target.closest(".item-handle")) {
    event.preventDefault();
    event.stopPropagation();
    appState.suppressPopoverOpenUntil = Date.now() + 500;
    const track = node.closest(".row-track");
    beginCreateInteraction(event, row, track, dates, { initiativeId: item.initiativeId });
    return;
  }
  event.stopPropagation();
  const handle = event.target.closest(".item-handle");
  const mode = handle ? handle.dataset.handle : "move";
  const original = { ...item };
  const track = node.closest(".row-track");
  const rect = track.getBoundingClientRect();
  const pointerStart = event.clientX;
  const initialRowElement = node.closest(".timeline-row");

  appState.dragState = {
    item,
    row,
    mode,
    original,
    dates,
    track,
    rect,
    pointerStart,
    initialRowElement,
    moved: false
  };

  const onMove = (moveEvent) => updateDraggedItem(moveEvent, node);
  const onUp = async (upEvent) => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    const updatedItem = finalizeDraggedItem(upEvent, node);
    appState.dragState = null;
    if (!updatedItem) {
      render();
      return;
    }

    const changed = JSON.stringify(original) !== JSON.stringify(updatedItem);
    if (!changed) {
      render();
      return;
    }

    if (
      original.typeId === "type-initiative"
      && getTimelineParticipantValueForItem(original) !== getTimelineParticipantValueForItem(updatedItem)
    ) {
      await moveInitiativeItemsToParticipant(original, getTimelineParticipantValueForItem(updatedItem), {
        startDate: updatedItem.startDate,
        endDate: updatedItem.endDate,
        color: updatedItem.color
      });
      return;
    }

    await runCommand({
      type: "upsert_item",
      payload: { item: updatedItem }
    }, {
      undo: { type: "upsert_item", payload: { item: original } },
      redo: { type: "upsert_item", payload: { item: updatedItem } }
    });
  };

  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
}

function updateDraggedItem(moveEvent, node) {
  const state = appState.dragState;
  const deltaDays = Math.round((moveEvent.clientX - state.pointerStart) / appState.ui.zoom);
  if (deltaDays !== 0) {
    state.moved = true;
  }
  const itemType = getItemType(state.item.typeId);
  const isPoint = itemType.kind === "point";
  const working = { ...state.item };

  if (state.mode === "move") {
    working.startDate = shiftDate(state.original.startDate, deltaDays);
    if (state.original.endDate) {
      working.endDate = shiftDate(state.original.endDate, deltaDays);
    }
  } else if (state.mode === "left") {
    const proposed = shiftDate(state.original.startDate, deltaDays);
    if (compareDateStrings(proposed, state.original.endDate || state.original.startDate) <= 0) {
      working.startDate = proposed;
    }
  } else if (state.mode === "right" && !isPoint) {
    const proposed = shiftDate(state.original.endDate || state.original.startDate, deltaDays);
    if (compareDateStrings(proposed, state.original.startDate) >= 0) {
      working.endDate = proposed;
    }
  }

  const rowTarget = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY)?.closest(".timeline-row");
  if (state.mode === "move" && rowTarget?.dataset.managerId === state.row.manager.id) {
    Object.assign(working, applyTimelineParticipantToItem(working, rowTarget.dataset.participantValue));
  }

  renderPreviewItem(node, working);
  state.previewItem = working;
}

function renderPreviewItem(node, item) {
  const itemType = getItemType(item.typeId);
  if (itemType.kind === "point") {
    const start = parseDate(appState.ui.startDate);
    const x = differenceInDays(start, parseDate(item.startDate)) * appState.ui.zoom + appState.ui.zoom / 2;
    node.style.left = `${x}px`;
    const pointDate = node.querySelector(".point-date");
    if (pointDate) {
      pointDate.textContent = formatCompactDate(item.startDate);
    }
    return;
  }
  const start = parseDate(appState.ui.startDate);
  const startDelta = differenceInDays(start, parseDate(item.startDate));
  const endDelta = differenceInDays(start, parseDate(item.endDate || item.startDate));
  node.style.left = `${startDelta * appState.ui.zoom + 3}px`;
  node.style.width = `${Math.max(appState.ui.zoom, (endDelta - startDelta + 1) * appState.ui.zoom - 6)}px`;

  const startLabel = node.querySelector(".item-date-label.start");
  if (startLabel) {
    startLabel.textContent = formatCompactDate(item.startDate);
  }

  const endLabel = node.querySelector(".item-date-label.end");
  if (endLabel) {
    endLabel.textContent = formatCompactDate(item.endDate || item.startDate);
  }
}

function finalizeDraggedItem() {
  appState.suppressPopoverOpenUntil = Date.now() + 250;
  return appState.dragState.previewItem || null;
}

function openItemPopover(item, initiative, row, anchorNode, clientX, clientY) {
  appState.selectedItemId = item.id;
  const rect = anchorNode.getBoundingClientRect();
  dom.popover.classList.remove("hidden");
  dom.popover.innerHTML = "";

  const type = getItemType(item.typeId);
  const supportsUnassigned = itemSupportsUnassignedTarget(item.typeId, item.initiativeId);
  const initiativeColorEditable = item.typeId === "type-initiative" && isUnassignedTimelineParticipantId(getTimelineParticipantValueForItem(item));
  const draft = {
    title: item.title,
    color: getItemColor(item, row.engineer),
    typeId: item.typeId,
    participantValue: getTimelineParticipantValueForItem(item),
    initiativeId: item.initiativeId,
    startDate: item.startDate,
    endDate: item.endDate || item.startDate
  };
  const header = document.createElement("div");
  header.className = "popover-header";
  header.innerHTML = `<button class="ghost-button compact-icon-button" data-close aria-label="Close">×</button>`;
  dom.popover.append(header);

  const grid = document.createElement("div");
  grid.className = "popover-grid";
  const typeField = popoverField("Type", selectInput(appState.data.itemTypes.map((entry) => ({ value: entry.id, label: entry.name })), item.typeId, (value) => {
    draft.typeId = value;
    draft.color = getDefaultItemColor(value, draft.participantValue, row.manager.id);
    rerenderPopover();
  }), true);
  typeField.classList.add("popover-type-field");
  const titleField = popoverField("Title", textInput(item.title, (value) => {
    draft.title = value;
  }), true);
  const colorField = popoverField("Color", colorInput(getItemColor(item, row.engineer), (value) => {
    draft.color = value;
  }));
  colorField.classList.toggle("hidden", !initiativeColorEditable);
  const engineerField = popoverField("Person", selectInput(getTimelineParticipantOptions(row.manager.id, { includeUnassigned: supportsUnassigned }), draft.participantValue, (value) => {
    draft.participantValue = value;
    if (draft.typeId === "type-initiative") {
      draft.color = getDefaultItemColor(draft.typeId, value, row.manager.id);
    }
    rerenderPopover();
  }));
  const startField = popoverField("Start", dateInput(item.startDate, (value) => {
    draft.startDate = value;
  }));
  const endField = type.kind === "point"
    ? popoverField("Date", dateInput(item.startDate, (value) => {
      draft.startDate = value;
      draft.endDate = value;
    }))
    : popoverField("End", dateInput(item.endDate || item.startDate, (value) => {
      draft.endDate = value;
    }));

  function rerenderPopover() {
    const nextParticipant = getTimelineParticipantByValue(row.manager.id, draft.participantValue) || row.engineer;
    openItemPopover(
      applyTimelineParticipantToItem({ ...item, ...draft, endDate: draft.endDate }, draft.participantValue),
      getInitiative(draft.initiativeId),
      {
        ...row,
        engineer: nextParticipant,
        managerTimelineId: nextParticipant.kind === "manager" ? nextParticipant.managerTimelineId : "",
        unassignedManagerId: nextParticipant.kind === "unassigned" ? nextParticipant.unassignedManagerId : ""
      },
      anchorNode,
      clientX,
      clientY
    );
  }

  grid.append(typeField, titleField, colorField, engineerField);
  grid.append(startField, endField);

  dom.popover.append(grid);

  const actions = document.createElement("div");
  actions.className = "popover-actions";

  const rightButtons = document.createElement("div");
  rightButtons.className = "button-row";

  const applyDraft = async () => {
    if (!draft.participantValue) {
      window.alert("Pick a person.");
      return;
    }
    const patch = applyTimelineParticipantToItem({
      title: draft.title,
      color: draft.color,
      typeId: draft.typeId,
      managerTimelineId: "",
      engineerId: "",
      unassignedManagerId: "",
      startDate: draft.startDate,
      endDate: draft.endDate
    }, draft.participantValue);
    patch.initiativeId = item.initiativeId || (draft.typeId === "type-initiative" ? draft.initiativeId : "");
    if (item.typeId === "type-initiative" && initiative && draft.title !== initiative.name) {
      await renameInitiativeEverywhere(initiative, draft.title);
    }
    if (initiativeColorEditable && initiative) {
      await updateInitiative(initiative, { color: draft.color });
    }
    const previousParticipantValue = getTimelineParticipantValueForItem(item);
    if (item.typeId === "type-initiative" && draft.participantValue !== previousParticipantValue) {
      await moveInitiativeItemsToParticipant(item, draft.participantValue, patch);
    } else {
      await updateItem(item, patch);
    }
    closePopover();
  };

  const applyBtn = document.createElement("button");
  applyBtn.className = "primary-button";
  applyBtn.textContent = "Apply";
  applyBtn.addEventListener("click", applyDraft);

  const deleteBtn = document.createElement("button");
  deleteBtn.className = "danger-button";
  deleteBtn.textContent = "Delete";
  deleteBtn.addEventListener("click", async () => {
    closePopover();
    await runCommand({
      type: "delete_entity",
      payload: { collectionName: "items", id: item.id }
    }, {
      undo: { type: "upsert_item", payload: { item } },
      redo: { type: "delete_entity", payload: { collectionName: "items", id: item.id } }
    });
  });

  rightButtons.append(applyBtn, deleteBtn);
  actions.append(rightButtons);
  dom.popover.append(actions);

  dom.popover.querySelector("[data-close]").addEventListener("click", closePopover);
  dom.popover.addEventListener("keydown", async (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    if (event.target instanceof HTMLButtonElement) {
      return;
    }
    event.preventDefault();
    await applyDraft();
  });
  positionPopover(rect, clientX, clientY);
  restoreSelectedItemHighlight();
}

function positionPopover(anchorRect, clientX, clientY) {
  const margin = 16;
  const preferredX = clientX || (anchorRect.right + 12);
  const preferredY = clientY || (anchorRect.top + 12);
  const popoverRect = dom.popover.getBoundingClientRect();

  let left = preferredX;
  if (left + popoverRect.width > window.innerWidth - margin) {
    left = anchorRect.left - popoverRect.width - 12;
  }
  if (left < margin) {
    left = margin;
  }

  let top = preferredY;
  if (top + popoverRect.height > window.innerHeight - margin) {
    top = window.innerHeight - popoverRect.height - margin;
  }
  if (top < margin) {
    top = margin;
  }

  dom.popover.style.left = `${left}px`;
  dom.popover.style.top = `${top}px`;
}

function closePopover() {
  dom.popover.classList.add("hidden");
  dom.popover.innerHTML = "";
  appState.selectedItemId = null;
  restoreSelectedItemHighlight();
}

function restoreSelectedItemHighlight() {
  document.querySelectorAll(".timeline-item").forEach((node) => {
    node.classList.toggle("item-selected", node.dataset.itemId === appState.selectedItemId);
  });
}

function popoverField(label, input, full = false) {
  const wrapper = document.createElement("label");
  if (full) {
    wrapper.classList.add("full");
  }
  const caption = document.createElement("span");
  caption.className = "muted";
  caption.textContent = label;
  wrapper.append(caption, input);
  return wrapper;
}

async function updateItem(item, patch) {
  const current = appState.data.items.find((entry) => entry.id === item.id) || item;
  const updatedItem = {
    ...current,
    ...patch,
    startDate: normalizeDateValue(patch.startDate ?? current.startDate, current.startDate),
    endDate: normalizeDateValue(patch.endDate ?? current.endDate, patch.startDate ?? current.startDate)
  };
  await runCommand({
    type: "upsert_item",
    payload: { item: updatedItem }
  }, {
    undo: { type: "upsert_item", payload: { item: current } },
      redo: { type: "upsert_item", payload: { item: updatedItem } }
  });
}

async function updateInitiative(initiative, patch) {
  const current = appState.data.initiatives.find((entry) => entry.id === initiative.id) || initiative;
  const updatedInitiative = { ...current, ...patch };
  await runCommand({
    type: "upsert_initiative",
    payload: { initiative: updatedInitiative }
  }, {
    undo: { type: "upsert_initiative", payload: { initiative: current } },
    redo: { type: "upsert_initiative", payload: { initiative: updatedInitiative } }
  });
}

async function renameInitiativeEverywhere(initiative, name) {
  const trimmedName = String(name || "").trim();
  if (!trimmedName || trimmedName === initiative.name) {
    return;
  }
  const nextItems = appState.data.items.map((entry) => (
    entry.initiativeId === initiative.id && entry.typeId === "type-initiative"
      ? { ...entry, title: trimmedName }
      : entry
  ));
  await runCommand({
    type: "replace_state",
    payload: {
      state: {
        ...appState.data,
        initiatives: appState.data.initiatives.map((entry) => (
          entry.id === initiative.id
            ? { ...entry, name: trimmedName }
            : entry
        )),
        items: nextItems
      }
    }
  });
}

async function moveInitiativeItemsToParticipant(initiativeItem, participantValue, initiativePatch = {}) {
  const currentParticipantValue = getTimelineParticipantValueForItem(initiativeItem);
  const managerId = initiativeItem.managerId;
  const targetItemExists = appState.data.items.some((item) => (
    item.id !== initiativeItem.id
    && item.managerId === managerId
    && item.initiativeId === initiativeItem.initiativeId
    && item.typeId === "type-initiative"
    && getTimelineParticipantValueForItem(item) === participantValue
  ));
  if (targetItemExists) {
    window.alert("That person already has this initiative on the timeline.");
    return;
  }

  const nextItems = appState.data.items.map((item) => {
    if (
      item.managerId !== managerId
      || item.initiativeId !== initiativeItem.initiativeId
      || getTimelineParticipantValueForItem(item) !== currentParticipantValue
    ) {
      return item;
    }
    const movedItem = applyTimelineParticipantToItem(item, participantValue);
    return item.id === initiativeItem.id
      ? { ...movedItem, ...initiativePatch }
      : movedItem;
  });

  await runCommand({
    type: "replace_state",
    payload: {
      state: {
        ...appState.data,
        items: nextItems
      }
    }
  });
}

async function reassignEngineerManager(engineer, managerId) {
  const nextEngineer = { ...engineer, managerId };
  const nextItems = appState.data.items.map((item) => (
    item.engineerId === engineer.id
      ? { ...item, managerId }
      : item
  ));
  await runCommand({
    type: "replace_state",
    payload: {
      state: {
        ...appState.data,
        engineers: appState.data.engineers.map((entry) => entry.id === engineer.id ? nextEngineer : entry),
        items: nextItems
      }
    }
  });
}

async function assignInitiativeToEngineer(initiative, engineerId, managerId, overrides = {}) {
  const unassignedItem = appState.data.items.find((item) => (
    item.managerId === managerId
    && item.initiativeId === initiative.id
    && item.typeId === "type-initiative"
    && item.unassignedManagerId === managerId
  ));
  if (unassignedItem) {
    await moveInitiativeItemsToParticipant(
      unassignedItem,
      engineerId,
      {
        startDate: overrides.startDate || unassignedItem.startDate,
        endDate: overrides.endDate || unassignedItem.endDate || unassignedItem.startDate,
        color: overrides.color || getDefaultItemColor("type-initiative", engineerId, managerId)
      }
    );
    return;
  }
  const existing = appState.data.items.find((item) => (
    item.managerId === managerId
    && item.engineerId === engineerId
    && item.initiativeId === initiative.id
    && item.typeId === "type-initiative"
  ));
  if (existing) {
    window.alert("That engineer already has this initiative on the timeline.");
    return;
  }

  const template = appState.data.items.find((item) => item.initiativeId === initiative.id && item.typeId === "type-initiative");
  const item = {
    id: crypto.randomUUID(),
    managerId,
    engineerId,
    initiativeId: initiative.id,
    typeId: "type-initiative",
    title: initiative.name,
    startDate: overrides.startDate || template?.startDate || appState.ui.startDate || appState.data.settings.defaultViewStart,
    endDate: overrides.endDate || template?.endDate || appState.ui.endDate || appState.data.settings.defaultViewEnd,
    color: overrides.color || getDefaultItemColor("type-initiative", engineerId),
    zIndex: nextZIndexForManager(managerId)
  };
  await runCommand({
    type: "upsert_item",
    payload: { item }
  });
}

function openCreateDialog(options = {}) {
  appState.createDialogContext = {
    initiativeId: options.initiativeId || "",
    participantValue: options.participantValue || options.engineerId || "",
    managerId: options.managerId || ""
  };
  const defaultTypeId = options.typeId || "type-initiative";
  syncSelectOptions(dom.createItemType, appState.data.itemTypes.map((itemType) => ({
    value: itemType.id,
    label: itemType.name
  })), defaultTypeId);
  syncSelectOptions(dom.createItemManager, appState.data.managers.map((manager) => ({
    value: manager.id,
    label: manager.name
  })), options.managerId || appState.ui.activeManagerId || appState.data.managers[0]?.id || "");
  syncCreateDialogEngineerOptions();

  const today = formatDate(new Date());
  if (appState.createDialogContext.participantValue) {
    dom.createItemEngineer.value = appState.createDialogContext.participantValue;
  }
  dom.createItemStart.value = options.startDate || appState.ui.startDate || today;
  dom.createItemEnd.value = options.endDate || appState.ui.endDate || appState.ui.startDate || today;
  dom.createItemTitle.value = "";
  syncCreateDialogInitiativeOptions();
  if (options.initiativeId && dom.createItemType.value === "type-initiative") {
    dom.createItemInitiative.value = options.initiativeId;
  }
  syncCreateDialogInitiativeMode();
  syncCreateDialogColor();

  dom.createItemBackdrop.classList.remove("hidden");
  dom.createItemDialog.classList.remove("hidden");
}

function closeCreateDialog() {
  appState.createDialogContext = null;
  dom.createItemBackdrop.classList.add("hidden");
  dom.createItemDialog.classList.add("hidden");
}

function openHolidayDialog() {
  dom.holidayDateInput.value = formatDate(new Date());
  dom.holidayDialogBackdrop.classList.remove("hidden");
  dom.holidayDialog.classList.remove("hidden");
}

function closeHolidayDialog() {
  dom.holidayDialogBackdrop.classList.add("hidden");
  dom.holidayDialog.classList.add("hidden");
}

function closeAdminPanel() {
  dom.adminPanel.classList.add("hidden");
  syncWorkspaceLayout();
}

function setAdminTab(tab) {
  appState.ui.adminTab = tab;
  syncAdminTabs();
  persistLocalUiState();
}

function syncAdminTabs() {
  const activeTab = appState.ui.adminTab || "calendar";
  dom.adminTabCalendar?.classList.toggle("active", activeTab === "calendar");
  dom.adminTabPeople?.classList.toggle("active", activeTab === "people");
  dom.adminTabTypes?.classList.toggle("active", activeTab === "types");
  dom.adminTabSections.forEach((section) => {
    section.classList.toggle("hidden", section.dataset.adminTab !== activeTab);
  });
}

async function updateHolidaySettings(nextHolidays) {
  await runCommand({
    type: "set_settings",
    payload: {
      settings: {
        holidays: normalizeHolidayDates(nextHolidays)
      }
    }
  }, null, false);
}

async function submitHolidayDialog() {
  const value = dom.holidayDateInput.value;
  if (!value) {
    window.alert("Pick a holiday date.");
    return;
  }
  await updateHolidaySettings([...(appState.data.settings.holidays || []), value]);
  closeHolidayDialog();
}

function syncCreateDialogEngineerOptions() {
  const managerId = dom.createItemManager.value;
  const participants = getTimelineParticipantOptions(managerId, {
    includeUnassigned: itemSupportsUnassignedTarget(dom.createItemType.value, appState.createDialogContext?.initiativeId || "")
  });
  const preferredParticipantValue = appState.createDialogContext?.participantValue || dom.createItemEngineer.value;
  syncSelectOptions(dom.createItemEngineer, participants, preferredParticipantValue || participants[0]?.value || "");
}

function syncCreateDialogInitiativeOptions() {
  const isInitiativeType = dom.createItemType.value === "type-initiative";
  const baseOptions = appState.data.initiatives.map((initiative) => ({
    value: initiative.id,
    label: initiative.name
  }));
  const options = isInitiativeType
    ? [{ value: "__new__", label: "New initiative" }]
    : baseOptions;
  const selected = isInitiativeType
    ? "__new__"
    : (appState.createDialogContext?.initiativeId || baseOptions[0]?.value || "");
  syncSelectOptions(dom.createItemInitiative, options, selected);
}

function getDefaultSecondaryTypeId() {
  return appState.data.itemTypes.find((itemType) => itemType.id !== "type-initiative")?.id || "type-initiative";
}

function syncCreateDialogInitiativeMode() {
  const typeId = dom.createItemType.value;
  const isInitiativeType = typeId === "type-initiative";
  dom.createInitiativeSelectLabel.classList.add("hidden");
  dom.createTitleLabel.classList.remove("hidden");
  const shouldShowColor = isInitiativeType && isUnassignedTimelineParticipantId(dom.createItemEngineer.value);
  dom.createItemColor.closest("label")?.classList.toggle("hidden", !shouldShowColor);
  if (isInitiativeType) {
    dom.createItemTitle.value = "";
  }
}

function syncCreateDialogColor() {
  const typeId = dom.createItemType.value;
  const participantValue = dom.createItemEngineer.value;
  const managerId = dom.createItemManager.value;
  const isInitiativeType = typeId === "type-initiative";
  const initiative = isInitiativeType ? getInitiative(dom.createItemInitiative.value) : null;
  const color = initiative?.color || dom.createItemColor.value || getDefaultItemColor(typeId, participantValue, managerId);
  dom.createItemColor.value = normalizeColor(color);
}

async function submitCreateDialog() {
  const typeId = dom.createItemType.value;
  const managerId = dom.createItemManager.value;
  const participantValue = dom.createItemEngineer.value;
  const participant = getTimelineParticipantByValue(managerId, participantValue);
  const startDate = normalizeDateValue(dom.createItemStart.value, "");
  const endDate = normalizeDateValue(dom.createItemEnd.value, startDate) || startDate;
  const isInitiativeType = typeId === "type-initiative";
  const initiativeId = appState.createDialogContext?.initiativeId || "";
  const supportsUnassigned = itemSupportsUnassignedTarget(typeId, initiativeId);
  const usesInitiativeColor = isInitiativeType && isUnassignedTimelineParticipantId(participantValue);
  const color = isInitiativeType && usesInitiativeColor
    ? dom.createItemColor.value
    : getDefaultItemColor(typeId, participantValue, managerId);

  if (!managerId || !participant || !startDate) {
    window.alert("Pick a manager, person, and start date.");
    return;
  }
  if (!supportsUnassigned && isUnassignedTimelineParticipantId(participantValue)) {
    window.alert("Only initiative work can stay unassigned.");
    return;
  }

  if (isInitiativeType) {
    const title = dom.createItemTitle.value.trim();
    if (!title) {
      window.alert("Give the initiative a name.");
      return;
    }
    await createInitiativeAndAssign({
      title,
      color,
      managerId,
      participantValue,
      startDate,
      endDate
    });
  } else {
    const title = dom.createItemTitle.value.trim() || "New Item";
    const baseItem = applyTimelineParticipantToItem({
      id: crypto.randomUUID(),
      managerId,
      engineerId: "",
      managerTimelineId: "",
      unassignedManagerId: "",
      initiativeId,
      typeId,
      title,
      startDate,
      endDate,
      color,
      zIndex: nextZIndexForManager(managerId)
    }, participantValue);
    await runCommand({
      type: "upsert_item",
      payload: {
        item: baseItem
      }
    });
  }

  closeCreateDialog();
}

async function createInitiativeAndAssign({ title, color, managerId, participantValue, startDate, endDate }) {
  const initiative = {
    id: crypto.randomUUID(),
    name: title,
    color
  };
  const item = applyTimelineParticipantToItem({
    id: crypto.randomUUID(),
    managerId,
    engineerId: "",
    managerTimelineId: "",
    unassignedManagerId: "",
    initiativeId: initiative.id,
    typeId: "type-initiative",
    title,
    startDate,
    endDate,
    color,
    zIndex: nextZIndexForManager(managerId)
  }, participantValue);
  await runCommand({
    type: "replace_state",
    payload: {
      state: {
        ...appState.data,
        initiatives: [...appState.data.initiatives, initiative],
        items: [...appState.data.items, item]
      }
    }
  });
}

async function runCommand(command, historyEntry = null, storeHistory = true) {
  const response = await fetch("/api/command", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ command })
  });
  const payload = await response.json();
  if (!payload.ok) {
    window.alert(payload.error || "Something went wrong");
    return;
  }
  appState.data = payload.state;
  if (historyEntry && storeHistory) {
    appState.localHistory.undo.push(historyEntry);
    if (appState.localHistory.undo.length > 20) {
      appState.localHistory.undo.shift();
    }
    appState.localHistory.redo = [];
  }
  render(false);
}

async function undoLastAction() {
  const entry = appState.localHistory.undo.pop();
  if (!entry) {
    return;
  }
  appState.localHistory.redo.push(entry);
  await runCommand(entry.undo, null, false);
}

async function redoLastAction() {
  const entry = appState.localHistory.redo.pop();
  if (!entry) {
    return;
  }
  appState.localHistory.undo.push(entry);
  await runCommand(entry.redo, null, false);
}

function updateHistoryButtons() {
  dom.undoButton.disabled = appState.localHistory.undo.length === 0;
  dom.redoButton.disabled = appState.localHistory.redo.length === 0;
}

function getCurrentSavedView() {
  return appState.data.views.find((view) => view.id === appState.ui.savedViewId);
}

function getViewsForManager(managerId) {
  return appState.data.views.filter((view) => view.ownerManagerId === managerId);
}

function applyViewState(viewState, savedViewId = "", preserveActiveManager = true) {
  appState.ui = {
    ...appState.ui,
    ...viewState,
    selectedTypeIds: sanitizeSelectedTypeIds(viewState.selectedTypeIds || appState.ui.selectedTypeIds),
    activeManagerId: preserveActiveManager ? appState.ui.activeManagerId : (viewState.activeManagerId || appState.ui.activeManagerId),
    savedViewId
  };
}

function hydrateLocalUiState() {
  try {
    const raw = window.localStorage.getItem(UI_STATE_STORAGE_KEY);
    if (!raw) {
      return;
    }
    const persisted = JSON.parse(raw);
    appState.ui = {
      ...appState.ui,
      ...persisted,
      activeManagerId: persisted.activeManagerId || appState.ui.activeManagerId,
      selectedManagerIds: Array.isArray(persisted.selectedManagerIds) ? persisted.selectedManagerIds : appState.ui.selectedManagerIds,
      selectedEngineerIds: Array.isArray(persisted.selectedEngineerIds) ? persisted.selectedEngineerIds : appState.ui.selectedEngineerIds,
      selectedInitiativeIds: Array.isArray(persisted.selectedInitiativeIds) ? persisted.selectedInitiativeIds : appState.ui.selectedInitiativeIds,
      selectedTypeIds: sanitizeSelectedTypeIds(Array.isArray(persisted.selectedTypeIds) ? persisted.selectedTypeIds : appState.ui.selectedTypeIds),
      rowOrder: Array.isArray(persisted.rowOrder) ? persisted.rowOrder : appState.ui.rowOrder,
      showDatesInHeader: typeof persisted.showDatesInHeader === "boolean" ? persisted.showDatesInHeader : appState.ui.showDatesInHeader,
      adminTab: typeof persisted.adminTab === "string" ? persisted.adminTab : appState.ui.adminTab
    };
    if (persisted.toolbarCollapsed) {
      dom.toolbar.classList.add("collapsed-section");
    }
    if (persisted.filtersCollapsed) {
      dom.pickerRow.classList.add("collapsed-section");
    }
  } catch {
    // Ignore malformed local UI state and fall back to defaults.
  }
}

function persistLocalUiState() {
  try {
    const payload = {
      ...serializeUiState(),
      toolbarCollapsed: dom.toolbar.classList.contains("collapsed-section"),
      filtersCollapsed: dom.pickerRow.classList.contains("collapsed-section")
    };
    window.localStorage.setItem(UI_STATE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore local storage failures.
  }
}

function serializeUiState() {
  return {
    activeManagerId: appState.ui.activeManagerId,
    selectedManagerIds: [...appState.ui.selectedManagerIds],
    selectedEngineerIds: [...appState.ui.selectedEngineerIds],
    selectedInitiativeIds: [...appState.ui.selectedInitiativeIds],
    selectedTypeIds: [...appState.ui.selectedTypeIds],
    viewMode: appState.ui.viewMode,
    zoom: appState.ui.zoom,
    showDatesInHeader: appState.ui.showDatesInHeader,
    startDate: appState.ui.startDate,
    endDate: appState.ui.endDate,
    rowOrder: [...appState.ui.rowOrder],
    adminTab: appState.ui.adminTab
  };
}

function currentViewNameSuggestion() {
  const manager = getManager(appState.ui.activeManagerId);
  return manager ? `${manager.name} View` : "Saved View";
}

function shouldShowHeaderDates() {
  return Boolean(appState.ui.showDatesInHeader) && appState.ui.zoom >= 16;
}

function managerTimelineParticipantId(managerId) {
  return `${MANAGER_TIMELINE_PARTICIPANT_PREFIX}${managerId}`;
}

function isManagerTimelineParticipantId(value) {
  return typeof value === "string" && value.startsWith(MANAGER_TIMELINE_PARTICIPANT_PREFIX);
}

function getManagerTimelineManagerId(value) {
  return isManagerTimelineParticipantId(value)
    ? value.slice(MANAGER_TIMELINE_PARTICIPANT_PREFIX.length)
    : "";
}

function unassignedTimelineParticipantId(managerId) {
  return `${UNASSIGNED_TIMELINE_PARTICIPANT_PREFIX}${managerId}`;
}

function isUnassignedTimelineParticipantId(value) {
  return typeof value === "string" && value.startsWith(UNASSIGNED_TIMELINE_PARTICIPANT_PREFIX);
}

function getUnassignedTimelineManagerId(value) {
  return isUnassignedTimelineParticipantId(value)
    ? value.slice(UNASSIGNED_TIMELINE_PARTICIPANT_PREFIX.length)
    : "";
}

function getManagerTimelineParticipant(manager) {
  return {
    id: managerTimelineParticipantId(manager.id),
    name: manager.name,
    color: manager.color,
    managerId: manager.id,
    kind: "manager",
    managerTimelineId: manager.id
  };
}

function getUnassignedTimelineParticipant(manager) {
  return {
    id: unassignedTimelineParticipantId(manager.id),
    name: "Unassigned",
    color: manager.color,
    managerId: manager.id,
    kind: "unassigned",
    managerTimelineId: "",
    unassignedManagerId: manager.id
  };
}

function itemTargetsParticipant(item, participant) {
  if (participant.kind === "manager") {
    return item.managerTimelineId === participant.managerTimelineId;
  }
  if (participant.kind === "unassigned") {
    return item.unassignedManagerId === participant.unassignedManagerId;
  }
  return item.engineerId === participant.id;
}

function managerHasUnassignedItems(managerId) {
  return appState.data.items.some((item) => item.managerId === managerId && item.unassignedManagerId === managerId);
}

function itemSupportsUnassignedTarget(typeId, initiativeId = "") {
  return typeId === "type-initiative" || Boolean(initiativeId);
}

function getTimelineParticipantsForManager(managerId, options = {}) {
  const { includeUnassigned = false } = options;
  const manager = getManager(managerId);
  const participants = [];
  if (manager?.showOnTimeline) {
    participants.push(getManagerTimelineParticipant(manager));
  }
  if (manager && includeUnassigned && managerHasUnassignedItems(managerId)) {
    participants.push(getUnassignedTimelineParticipant(manager));
  }
  getEngineersForManager(managerId).forEach((engineer) => {
    participants.push({
      ...engineer,
      kind: "engineer",
      managerTimelineId: "",
      unassignedManagerId: ""
    });
  });
  return participants;
}

function getTimelineParticipantOptions(managerId, options = {}) {
  const { includeUnassigned = false } = options;
  const participants = getTimelineParticipantsForManager(managerId);
  const visibleParticipants = includeUnassigned
    ? [getUnassignedTimelineParticipant(getManager(managerId)), ...participants].filter(Boolean)
    : participants;
  return visibleParticipants.map((participant) => ({
    value: participant.id,
    label: participant.name
  }));
}

function getTimelineParticipantByValue(managerId, value) {
  if (isUnassignedTimelineParticipantId(value)) {
    const manager = getManager(getUnassignedTimelineManagerId(value) || managerId);
    return manager ? getUnassignedTimelineParticipant(manager) : null;
  }
  if (isManagerTimelineParticipantId(value)) {
    const manager = getManager(getManagerTimelineManagerId(value));
    return manager ? getManagerTimelineParticipant(manager) : null;
  }
  const engineer = appState.data.engineers.find((entry) => entry.id === value);
  if (!engineer) {
    return null;
  }
  return {
    ...engineer,
    kind: "engineer",
    managerTimelineId: "",
    unassignedManagerId: ""
  };
}

function getTimelineParticipantValueForItem(item) {
  if (item.unassignedManagerId) {
    return unassignedTimelineParticipantId(item.unassignedManagerId);
  }
  return item.managerTimelineId
    ? managerTimelineParticipantId(item.managerTimelineId)
    : item.engineerId;
}

function applyTimelineParticipantToItem(item, participantValue) {
  if (isUnassignedTimelineParticipantId(participantValue)) {
    return {
      ...item,
      engineerId: "",
      managerTimelineId: "",
      unassignedManagerId: getUnassignedTimelineManagerId(participantValue)
    };
  }
  if (isManagerTimelineParticipantId(participantValue)) {
    return {
      ...item,
      engineerId: "",
      managerTimelineId: getManagerTimelineManagerId(participantValue),
      unassignedManagerId: ""
    };
  }
  return {
    ...item,
    engineerId: participantValue,
    managerTimelineId: "",
    unassignedManagerId: ""
  };
}

function getVisibleEngineerOptions() {
  return appState.data.managers
    .filter((manager) => manager.showOnTimeline)
    .map((manager) => getManagerTimelineParticipant(manager))
    .concat(appState.data.engineers);
}

function getVisibleInitiativeOptions() {
  const grouped = new Map();
  getFilteredItems({ ignoreInitiativeFilter: true })
    .filter((item) => !item.unassignedManagerId && item.initiativeId)
    .forEach((item) => {
      const initiative = getInitiative(item.initiativeId);
      const title = initiative?.name || item.title;
      const key = normalizeInitiativeGroupKey(title);
      if (!key) {
        return;
      }
      if (!grouped.has(key)) {
        grouped.set(key, {
          id: key,
          name: title,
          color: initiative?.color || item.color || "#0ea5c6",
          initiativeIds: []
        });
      }
      const entry = grouped.get(key);
      if (!entry.initiativeIds.includes(item.initiativeId)) {
        entry.initiativeIds.push(item.initiativeId);
      }
    });

  return [...grouped.values()].sort((left, right) => left.name.localeCompare(right.name));
}

function getVisibleTypeOptions() {
  return appState.data.itemTypes.filter((itemType) => itemType.id !== "type-initiative");
}

function getEditableInitiativeOptions() {
  return appState.data.initiatives.map((initiative) => ({ value: initiative.id, label: initiative.name }));
}

function getEditableEngineerOptions(managerId) {
  return getEngineersForManager(managerId)
    .map((engineer) => ({ value: engineer.id, label: engineer.name }));
}

function getDefaultInitiativeIdForEngineer(managerId, engineerId) {
  const recent = appState.data.items.find((item) => item.managerId === managerId && item.engineerId === engineerId);
  return recent?.initiativeId || appState.data.initiatives[0]?.id || "";
}

function nextZIndexForManager(managerId) {
  return Math.max(10, ...appState.data.items.filter((item) => item.managerId === managerId).map((item) => item.zIndex || 0)) + 1;
}

function getManager(id) {
  return appState.data.managers.find((manager) => manager.id === id);
}

function getManagerIdForEngineer(engineer) {
  if (engineer.managerId) {
    return engineer.managerId;
  }
  const existingItem = appState.data.items.find((item) => item.engineerId === engineer.id);
  return existingItem?.managerId || appState.data.managers[0]?.id || "";
}

function getEngineersForManager(managerId) {
  return appState.data.engineers.filter((engineer) => getManagerIdForEngineer(engineer) === managerId);
}

function getInitiative(id) {
  return appState.data.initiatives.find((initiative) => initiative.id === id);
}

function getItemType(id) {
  return appState.data.itemTypes.find((itemType) => itemType.id === id) || appState.data.itemTypes[0];
}

function getItemColor(item, engineer) {
  const type = getItemType(item.typeId);
  if (type.id === "type-initiative") {
    if (item.unassignedManagerId) {
      return getInitiative(item.initiativeId)?.color || item.color || type.color;
    }
    return engineer?.color || type.color;
  }
  return type.color;
}

function getDefaultItemColor(typeId, participantValue, managerId = "") {
  const type = getItemType(typeId);
  if (type.id === "type-initiative") {
    if (isUnassignedTimelineParticipantId(participantValue)) {
      return getManager(getUnassignedTimelineManagerId(participantValue))?.color || getManager(managerId)?.color || type.color;
    }
    if (isManagerTimelineParticipantId(participantValue)) {
      return getManager(getManagerTimelineManagerId(participantValue))?.color || getManager(managerId)?.color || type.color;
    }
    const engineer = appState.data.engineers.find((entry) => entry.id === participantValue);
    return engineer?.color || type.color;
  }
  return type.color;
}

function matchesEngineerFilter(engineer) {
  return !appState.ui.selectedEngineerIds.length || appState.ui.selectedEngineerIds.includes(engineer.id);
}

function matchesInitiativeFilter(initiative) {
  return !appState.ui.selectedInitiativeIds.length || appState.ui.selectedInitiativeIds.includes(initiative.id);
}

function syncSelectOptions(select, options, selectedValue) {
  select.innerHTML = "";
  options.forEach((optionData) => {
    const option = document.createElement("option");
    option.value = optionData.value;
    option.textContent = optionData.label;
    if (optionData.value === selectedValue) {
      option.selected = true;
    }
    select.append(option);
  });
}

function textInput(value, onCommit) {
  const input = document.createElement("input");
  input.type = "text";
  input.value = value || "";
  input.addEventListener("input", () => onCommit(input.value.trim()));
  input.addEventListener("change", () => onCommit(input.value.trim()));
  return input;
}

function dateInput(value, onCommit) {
  const input = document.createElement("input");
  input.type = "date";
  input.value = value;
  input.addEventListener("change", () => onCommit(input.value));
  return input;
}

function colorInput(value, onCommit) {
  const input = document.createElement("input");
  input.type = "color";
  input.value = normalizeColor(value);
  input.addEventListener("input", () => onCommit(input.value));
  return input;
}

function checkboxInput(value, onCommit) {
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = Boolean(value);
  input.addEventListener("change", () => onCommit(input.checked));
  return input;
}

function numberInput(value, min, max, onCommit, step = 1) {
  const input = document.createElement("input");
  input.type = "number";
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.addEventListener("change", () => onCommit(input.value));
  return input;
}

function selectInput(options, selectedValue, onCommit) {
  const select = document.createElement("select");
  options.forEach((entry) => {
    const option = document.createElement("option");
    option.value = entry.value;
    option.textContent = entry.label;
    if (entry.value === selectedValue) {
      option.selected = true;
    }
    select.append(option);
  });
  select.addEventListener("change", () => onCommit(select.value));
  return select;
}

function deleteButton(onClick) {
  const button = document.createElement("button");
  button.className = "danger-button icon-button compact-icon-button";
  button.textContent = "🗑";
  button.title = "Delete";
  button.addEventListener("click", onClick);
  return button;
}

function enumerateDates(startDateString, endDateString) {
  const dates = [];
  let cursor = parseDate(startDateString);
  const end = parseDate(endDateString);
  while (cursor <= end) {
    dates.push(new Date(cursor));
    cursor = addDays(cursor, 1);
  }
  return dates;
}

function splitIntoMonths(dates) {
  const segments = [];
  let current = null;
  dates.forEach((date) => {
    const key = `${date.getFullYear()}-${date.getMonth()}`;
    if (!current || current.key !== key) {
      if (current) {
        segments.push(current);
      }
      current = {
        key,
        days: [],
        quarter: getQuarterInfo(date).quarter,
        isQuarterStart: getQuarterInfo(date).isQuarterStart
      };
    }
    current.days.push(date);
  });
  if (current) {
    segments.push(current);
  }
  return segments;
}

function getQuarterInfo(date) {
  const startMonth = Number(appState.data.settings.quarterStartMonth) - 1;
  const offset = (date.getMonth() - startMonth + 12) % 12;
  const quarter = Math.floor(offset / 3) + 1;
  return {
    quarter,
    isQuarterStart: offset % 3 === 0
  };
}

function quarterColor(date) {
  const { quarter } = getQuarterInfo(date);
  const bandIndex = (quarter - 1) % 2;
  return bandIndex === 0
    ? appState.data.settings.quarterBaseColor
    : lightenColor(appState.data.settings.quarterBaseColor, 0.26);
}

function normalizeHolidayDates(values) {
  return [...new Set((values || []).filter(Boolean))].sort((left, right) => compareDateStrings(left, right));
}

function isHoliday(date) {
  return (appState.data.settings.holidays || []).includes(formatDate(date));
}

function isSingleManagerView() {
  const visibleManagerIds = new Set(getFilteredItems().map((item) => item.managerId));
  if (visibleManagerIds.size > 0) {
    return visibleManagerIds.size === 1;
  }

  const selectedCount = appState.ui.selectedManagerIds.length || appState.data.managers.length;
  return selectedCount === 1;
}

function varLeftWidth() {
  return Number(getComputedStyle(document.documentElement).getPropertyValue("--left-column-width").replace("px", ""));
}

function parseDate(value) {
  return new Date(`${value}T12:00:00`);
}

function normalizeDateValue(value, fallback = "") {
  if (!value) {
    return fallback;
  }
  const trimmed = String(value).trim();
  const match = trimmed.match(/^(\d{1,4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return fallback;
  }
  const normalized = `${match[1].padStart(4, "0")}-${match[2]}-${match[3]}`;
  const parsed = parseDate(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return fallback;
  }
  const year = parsed.getFullYear();
  if (year < 2000 || year > 2100) {
    return fallback;
  }
  return formatDate(parsed) === normalized ? normalized : fallback;
}

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatCompactDate(value) {
  const date = parseDate(value);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

function dateIndex(dates, value) {
  return differenceInDays(dates[0], parseDate(value));
}

function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}

function shiftDate(value, days) {
  return formatDate(addDays(parseDate(value), days));
}

function differenceInDays(start, end) {
  return Math.round((stripTime(end) - stripTime(start)) / DAY_MS);
}

function stripTime(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function compareDateStrings(left, right) {
  return stripTime(parseDate(left)) - stripTime(parseDate(right));
}

function intersectsRange(leftStart, leftEnd, rightStart, rightEnd) {
  return compareDateStrings(leftStart, rightEnd) <= 0 && compareDateStrings(rightStart, leftEnd) <= 0;
}

function isWeekend(date) {
  return date.getDay() === 0 || date.getDay() === 6;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function toggleList(list, value) {
  return list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value];
}

function normalizeColor(value) {
  if (!value.startsWith("#")) {
    return "#0ea5c6";
  }
  return value;
}

function blendHexWithWhite(hex, alpha = 1) {
  const safeAlpha = clamp(Number.isFinite(alpha) ? alpha : 1, 0, 1);
  const { r, g, b } = hexToRgb(normalizeColor(hex));
  const blend = (channel) => Math.round(255 - ((255 - channel) * safeAlpha));
  return `#${[blend(r), blend(g), blend(b)].map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

function randomPaletteColor() {
  const choices = ["#7dd3fc", "#a7f3d0", "#fbcfe8", "#fde68a", "#c4b5fd", "#bfdbfe", "#f9a8d4", "#86efac"];
  return choices[Math.floor(Math.random() * choices.length)];
}

function lightenColor(hex, amount) {
  const { h, s, l } = rgbToHsl(hexToRgb(hex));
  return hslToHex(h, s, clamp(l + amount, 0, 0.92));
}

function persistTimelineScrollPosition() {
  try {
    window.localStorage.setItem(TIMELINE_SCROLL_STORAGE_KEY, String(dom.timelineShell.scrollLeft || 0));
  } catch {
    // Ignore local storage failures.
  }
}

function restoreTimelineScrollPosition() {
  try {
    const raw = window.localStorage.getItem(TIMELINE_SCROLL_STORAGE_KEY);
    if (!raw) {
      return;
    }
    const value = Number(raw);
    if (!Number.isNaN(value)) {
      window.requestAnimationFrame(() => {
        const maxScrollLeft = Math.max(0, dom.timelineShell.scrollWidth - dom.timelineShell.clientWidth);
        dom.timelineShell.scrollLeft = Math.min(value, maxScrollLeft);
      });
    }
  } catch {
    // Ignore local storage failures.
  }
}

function contrastingTextColor(hex) {
  const rgb = hexToRgb(hex);
  const luminance = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
  return luminance > 0.7 ? "#0b1726" : "#ffffff";
}

function hexToRgb(hex) {
  const normalized = hex.replace("#", "");
  const safe = normalized.length === 3
    ? normalized.split("").map((char) => char + char).join("")
    : normalized;
  const number = parseInt(safe, 16);
  return {
    r: (number >> 16) & 255,
    g: (number >> 8) & 255,
    b: number & 255
  };
}

function hexToRgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function rgbToHsl({ r, g, b }) {
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case red:
        h = (green - blue) / d + (green < blue ? 6 : 0);
        break;
      case green:
        h = (blue - red) / d + 2;
        break;
      default:
        h = (red - green) / d + 4;
        break;
    }
    h /= 6;
  }

  return { h, s, l };
}

function hslToHex(h, s, l) {
  const hueToRgb = (p, q, t) => {
    let value = t;
    if (value < 0) value += 1;
    if (value > 1) value -= 1;
    if (value < 1 / 6) return p + (q - p) * 6 * value;
    if (value < 1 / 2) return q;
    if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
    return p;
  };

  let r;
  let g;
  let b;

  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hueToRgb(p, q, h + 1 / 3);
    g = hueToRgb(p, q, h);
    b = hueToRgb(p, q, h - 1 / 3);
  }

  const toHex = (value) => Math.round(value * 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

init();
