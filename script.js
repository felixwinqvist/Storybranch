const MAX_CHILDREN = 3;
const NODE_WIDTH = 270;
const LEVEL_GAP_X = 360;
const LEVEL_GAP_Y = 170;

const state = {
  nodes: [],
  selectedId: null,
  pan: {
    isDragging: false,
    startX: 0,
    startY: 0,
    scrollLeft: 0,
    scrollTop: 0
  },
  collapseAll: false
};

const els = {

  projectTitle: document.getElementById("projectTitle"),
  rootTitle: document.getElementById("rootTitle"),
  rootText: document.getElementById("rootText"),
  createRootBtn: document.getElementById("createRootBtn"),
  loadDemoBtn: document.getElementById("loadDemoBtn"),

  saveProjectBtn: document.getElementById("saveProjectBtn"),
loadProjectBtn: document.getElementById("loadProjectBtn"),
newProjectBtn: document.getElementById("newProjectBtn"),
clearAllBtn: document.getElementById("clearAllBtn"),

  selectedNodeEmpty: document.getElementById("selectedNodeEmpty"),
  selectedNodePanel: document.getElementById("selectedNodePanel"),
  nodeTitle: document.getElementById("nodeTitle"),
  nodeText: document.getElementById("nodeText"),
  nodeType: document.getElementById("nodeType"),
  saveNodeBtn: document.getElementById("saveNodeBtn"),
  deleteNodeBtn: document.getElementById("deleteNodeBtn"),

  childTitle: document.getElementById("childTitle"),
  childText: document.getElementById("childText"),
  childType: document.getElementById("childType"),
  addChildBtn: document.getElementById("addChildBtn"),

  fitViewBtn: document.getElementById("fitViewBtn"),
  toggleCollapseAllBtn: document.getElementById("toggleCollapseAllBtn"),
  exportBtn: document.getElementById("exportBtn"),

  boardViewport: document.getElementById("boardViewport"),
  boardCanvas: document.getElementById("boardCanvas"),
  nodesLayer: document.getElementById("nodesLayer"),
  connections: document.getElementById("connections"),
  emptyState: document.getElementById("emptyState")
};

function uid() {
  return "node_" + Math.random().toString(36).slice(2, 10);
}

function typeLabel(type) {
  if (type === "event") return "Händelse";
  if (type === "choice") return "Val";
  return "Utfall";
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function getNode(id) {
  return state.nodes.find(node => node.id === id) || null;
}

function getChildren(id) {
  return state.nodes.filter(node => node.parentId === id);
}

function getRoots() {
  return state.nodes.filter(node => !node.parentId);
}

function countChildren(id) {
  return getChildren(id).length;
}

function collectDescendants(id) {
  const result = [];
  const stack = [id];

  while (stack.length) {
    const current = stack.pop();
    const children = getChildren(current);
    for (const child of children) {
      result.push(child.id);
      stack.push(child.id);
    }
  }

  return result;
}

function isVisible(node) {
  if (!node.parentId) return true;

  let current = getNode(node.parentId);
  while (current) {
    if (current.collapsed) return false;
    if (!current.parentId) break;
    current = getNode(current.parentId);
  }
  return true;
}

function createNode({ title, text, type, parentId = null }) {
  return {
    id: uid(),
    title,
    text,
    type,
    parentId,
    collapsed: false,
    x: 0,
    y: 0
  };
}

function createRootNode() {
  const title = els.rootTitle.value.trim();
  const text = els.rootText.value.trim();

  if (!title) {
    alert("Skriv en titel för startnoden.");
    return;
  }

  const rootExists = getRoots().length > 0;
  if (rootExists) {
    const ok = confirm("Det finns redan en startnod. Vill du ändå skapa en ny fristående startgren?");
    if (!ok) return;
  }

  const node = createNode({
    title,
    text,
    type: "event",
    parentId: null
  });

  state.nodes.push(node);
  layoutTree();
  selectNode(node.id);

  els.rootTitle.value = "";
  els.rootText.value = "";
}

function selectNode(id) {
  state.selectedId = id;
  const node = getNode(id);

  if (!node) {
    els.selectedNodeEmpty.classList.remove("hidden");
    els.selectedNodePanel.classList.add("hidden");
    return;
  }

  els.selectedNodeEmpty.classList.add("hidden");
  els.selectedNodePanel.classList.remove("hidden");

  els.nodeTitle.value = node.title;
  els.nodeText.value = node.text;
  els.nodeType.value = node.type;

  render();
}

function saveSelectedNode() {
  const node = getNode(state.selectedId);
  if (!node) return;

  const title = els.nodeTitle.value.trim();
  if (!title) {
    alert("Titeln får inte vara tom.");
    return;
  }

  node.title = title;
  node.text = els.nodeText.value.trim();
  node.type = els.nodeType.value;

  layoutTree();
  render();
}

function deleteSelectedNode() {
  if (!state.selectedId) return;

  const ok = confirm("Ta bort vald nod och alla undergrenar?");
  if (!ok) return;

  const toRemove = new Set([state.selectedId, ...collectDescendants(state.selectedId)]);
  state.nodes = state.nodes.filter(node => !toRemove.has(node.id));
  state.selectedId = null;

  els.selectedNodeEmpty.classList.remove("hidden");
  els.selectedNodePanel.classList.add("hidden");

  layoutTree();
  render();
}

function addChildToSelected() {
  const parent = getNode(state.selectedId);
  if (!parent) {
    alert("Välj en nod först.");
    return;
  }

  if (countChildren(parent.id) >= MAX_CHILDREN) {
    alert("Den här noden har redan max 3 grenar.");
    return;
  }

  const title = els.childTitle.value.trim();
  const text = els.childText.value.trim();
  const type = els.childType.value;

  if (!title) {
    alert("Skriv en titel för den nya grenen.");
    return;
  }

  const node = createNode({
    title,
    text,
    type,
    parentId: parent.id
  });

  state.nodes.push(node);

  els.childTitle.value = "";
  els.childText.value = "";

  parent.collapsed = false;
  layoutTree();
  render();
}

function toggleNodeCollapse(id) {
  const node = getNode(id);
  if (!node) return;

  const children = getChildren(id);
  if (!children.length) return;

  node.collapsed = !node.collapsed;
  render();
}

function layoutTree() {
  const roots = getRoots();
  let startY = 120;

  for (const root of roots) {
    const usedHeight = layoutSubtree(root, 120, startY);
    startY += usedHeight + 120;
  }
}

function layoutSubtree(node, x, topY) {
  const children = getChildren(node.id);

  node.x = x;

  if (node.collapsed || children.length === 0) {
    node.y = topY;
    return 180;
  }

  let currentY = topY;
  const childHeights = [];

  for (const child of children) {
    const h = layoutSubtree(child, x + LEVEL_GAP_X, currentY);
    childHeights.push(h);
    currentY += h + 26;
  }

  const totalChildrenHeight =
    childHeights.reduce((sum, value) => sum + value, 0) +
    Math.max(0, children.length - 1) * 26;

  node.y = topY + (totalChildrenHeight / 2) - 85;
  return Math.max(180, totalChildrenHeight);
}

function render() {
  els.nodesLayer.innerHTML = "";
  els.connections.innerHTML = "";

  const visibleNodes = state.nodes.filter(isVisible);
  els.emptyState.classList.toggle("show", state.nodes.length === 0);

  for (const node of visibleNodes) {
    const article = document.createElement("article");
    article.className = `node ${node.type} ${state.selectedId === node.id ? "selected" : ""} ${node.collapsed ? "collapsed" : ""}`;
    article.style.left = `${node.x}px`;
    article.style.top = `${node.y}px`;

    const childCount = countChildren(node.id);
    const collapseLabel = node.collapsed ? "Öppna" : "Fäll ihop";

    article.innerHTML = `
      <div class="node-head">
        <div class="node-type">
          <span class="node-dot"></span>
          ${typeLabel(node.type)}
        </div>
        <h3 class="node-title">${escapeHtml(node.title)}</h3>
      </div>

      <div class="node-body">
        <p class="node-text">${escapeHtml(node.text || "Ingen beskrivning ännu.")}</p>

        <div class="node-footer">
          <div class="node-meta">${childCount}/3 grenar</div>
          <div class="node-actions">
            ${childCount > 0 ? `<button class="mini-btn collapse-btn" data-id="${node.id}">${collapseLabel}</button>` : ""}
            <button class="mini-btn select-btn" data-id="${node.id}">Välj</button>
          </div>
        </div>
      </div>
    `;

    els.nodesLayer.appendChild(article);
  }

  drawConnections(visibleNodes);
  bindNodeButtons();
}

function bindNodeButtons() {
  document.querySelectorAll(".select-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      selectNode(btn.dataset.id);
    });
  });

  document.querySelectorAll(".collapse-btn").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleNodeCollapse(btn.dataset.id);
    });
  });

  document.querySelectorAll(".node").forEach(nodeEl => {
    nodeEl.addEventListener("click", () => {
      const buttons = nodeEl.querySelectorAll("button:hover");
      if (buttons.length) return;
      const id = findNodeIdByPosition(nodeEl.style.left, nodeEl.style.top);
      if (id) selectNode(id);
    });
  });
}

function findNodeIdByPosition(left, top) {
  const x = parseInt(left, 10);
  const y = parseInt(top, 10);
  const node = state.nodes.find(n => n.x === x && n.y === y);
  return node ? node.id : null;
}

function drawConnections(visibleNodes) {
  for (const node of visibleNodes) {
    if (!node.parentId) continue;

    const parent = getNode(node.parentId);
    if (!parent || !isVisible(parent)) continue;

    const startX = parent.x + NODE_WIDTH;
    const startY = parent.y + 75;
    const endX = node.x;
    const endY = node.y + 75;

    const curve = Math.max(80, (endX - startX) * 0.45);

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute(
      "d",
      `M ${startX} ${startY} C ${startX + curve} ${startY}, ${endX - curve} ${endY}, ${endX} ${endY}`
    );
    path.setAttribute("class", "connection-line");

    els.connections.appendChild(path);
  }
}

function fitView() {
  els.boardViewport.scrollTo({
    left: 0,
    top: 0,
    behavior: "smooth"
  });
}

function toggleCollapseAll() {
  state.collapseAll = !state.collapseAll;
  for (const node of state.nodes) {
    if (getChildren(node.id).length > 0) {
      node.collapsed = state.collapseAll;
    }
  }
  render();
}

function exportJSON() {
  const payload = {
    projectTitle: els.projectTitle.value.trim(),
    nodes: state.nodes
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json"
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "story-branches.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function enableBoardPanning() {
  const viewport = els.boardViewport;

  viewport.addEventListener("mousedown", (e) => {
    // ignorera klick på UI
    if (
      e.target.closest(".node") ||
      e.target.closest("button") ||
      e.target.closest("input") ||
      e.target.closest("textarea")
    ) {
      return;
    }

    state.pan.isDragging = true;
    state.pan.startX = e.clientX;
    state.pan.startY = e.clientY;
    state.pan.scrollLeft = viewport.scrollLeft;
    state.pan.scrollTop = viewport.scrollTop;

    viewport.style.cursor = "grabbing";
  });

  window.addEventListener("mousemove", (e) => {
    if (!state.pan.isDragging) return;

    const dx = e.clientX - state.pan.startX;
    const dy = e.clientY - state.pan.startY;

    viewport.scrollLeft = state.pan.scrollLeft - dx;
    viewport.scrollTop = state.pan.scrollTop - dy;
  });

  window.addEventListener("mouseup", () => {
    state.pan.isDragging = false;
    viewport.style.cursor = "grab";
  });
}

function loadDemo() {
  state.nodes = [];

  const root = createNode({
    title: "Hjälten hittar ett förbjudet valv",
    text: "I ruinerna under staden finns ett valv som kan förändra hela rikets framtid.",
    type: "event"
  });

  state.nodes.push(root);

  const c1 = createNode({
    title: "Bryt upp valvet",
    text: "Ett riskfyllt och aggressivt val.",
    type: "choice",
    parentId: root.id
  });

  const c2 = createNode({
    title: "Leta efter nyckeln",
    text: "Ett försiktigt val med fler möjliga relationer.",
    type: "choice",
    parentId: root.id
  });

  const c3 = createNode({
    title: "Lämna platsen",
    text: "Spelaren väljer att återvända senare.",
    type: "choice",
    parentId: root.id
  });

  state.nodes.push(c1, c2, c3);

  const o1 = createNode({
    title: "Larmet går",
    text: "Vakterna aktiveras och nya fiender dyker upp.",
    type: "outcome",
    parentId: c1.id
  });

  const o2 = createNode({
    title: "Artefakten hittas",
    text: "Spelaren hittar något mycket mäktigt.",
    type: "outcome",
    parentId: c1.id
  });

  const o3 = createNode({
    title: "En förbannelse väcks",
    text: "Mörk magi börjar sprida sig genom staden.",
    type: "outcome",
    parentId: c1.id
  });

  state.nodes.push(o1, o2, o3);

  const n1 = createNode({
    title: "Allierad erbjuder hjälp",
    text: "En ny viktig karaktär går att rekrytera.",
    type: "event",
    parentId: c2.id
  });

  const n2 = createNode({
    title: "Fienden hinner först",
    text: "Spelets konflikt eskalerar tidigare än planerat.",
    type: "outcome",
    parentId: c2.id
  });

  state.nodes.push(n1, n2);

  const d1 = createNode({
    title: "Artefakten korrumperar hjälten",
    text: "Nya moraliska val öppnas i nästa kapitel.",
    type: "event",
    parentId: o2.id
  });

  state.nodes.push(d1);

  layoutTree();
  render();
  fitView();
}

els.createRootBtn.addEventListener("click", createRootNode);
els.loadDemoBtn.addEventListener("click", loadDemo);
els.saveNodeBtn.addEventListener("click", saveSelectedNode);
els.deleteNodeBtn.addEventListener("click", deleteSelectedNode);
els.addChildBtn.addEventListener("click", addChildToSelected);
els.fitViewBtn.addEventListener("click", fitView);
els.toggleCollapseAllBtn.addEventListener("click", toggleCollapseAll);
els.exportBtn.addEventListener("click", exportJSON);

enableBoardPanning();
render();

function saveProject() {
  const name = prompt("Namn på projekt:");
  if (!name) return;

  const data = {
    name,
    nodes: state.nodes
  };

  localStorage.setItem("story_" + name, JSON.stringify(data));

  alert("Projekt sparat!");
}

function loadProject() {
  const keys = Object.keys(localStorage).filter(k => k.startsWith("story_"));

  if (keys.length === 0) {
    alert("Inga sparade projekt.");
    return;
  }

  const list = keys.map(k => k.replace("story_", "")).join("\\n");
  const name = prompt("Vilket projekt vill du ladda?\\n" + list);

  if (!name) return;

  const data = localStorage.getItem("story_" + name);
  if (!data) {
    alert("Projekt hittades inte.");
    return;
  }

  const parsed = JSON.parse(data);
  state.nodes = parsed.nodes || [];
  state.selectedId = null;

  layoutTree();
  render();

  alert("Projekt laddat!");
}
function clearAll() {
  const ok = confirm("Radera hela storyn?");
  if (!ok) return;

  state.nodes = [];
  state.selectedId = null;

  render();
}

function newProject() {
  const ok = confirm("Starta nytt projekt?");
  if (!ok) return;

  state.nodes = [];
  state.selectedId = null;

  els.projectTitle.value = "";

  render();
}

els.saveProjectBtn.addEventListener("click", saveProject);
els.loadProjectBtn.addEventListener("click", loadProject);
els.clearAllBtn.addEventListener("click", clearAll);
els.newProjectBtn.addEventListener("click", newProject);