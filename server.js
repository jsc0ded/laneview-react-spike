const http = require("node:http");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const { URL } = require("node:url");

const HOST = process.env.HOST || "0.0.0.0";
const PORT = Number(process.env.PORT || 4310);

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_DIR = path.join(ROOT, "data");
const DATA_FILE = path.join(DATA_DIR, "app-data.json");
const SEED_FILE = path.join(DATA_DIR, "seed-data.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

let state = null;
let persistQueue = Promise.resolve();
const sseClients = new Set();

async function ensureDataFile() {
  await fsp.mkdir(DATA_DIR, { recursive: true });
  try {
    await fsp.access(DATA_FILE);
  } catch {
    const seed = await fsp.readFile(SEED_FILE, "utf8");
    await fsp.writeFile(DATA_FILE, seed, "utf8");
  }
}

async function loadState() {
  await ensureDataFile();
  let raw = await fsp.readFile(DATA_FILE, "utf8");
  state = normalizeState(JSON.parse(raw));
  if (Array.isArray(state.items) && state.items.length === 0) {
    raw = await fsp.readFile(SEED_FILE, "utf8");
    state = normalizeState(JSON.parse(raw));
    await fsp.writeFile(DATA_FILE, raw, "utf8");
  }
  state.meta = state.meta || {};
  state.meta.revision = Number(state.meta.revision || 1);
  state.meta.updatedAt = state.meta.updatedAt || new Date().toISOString();
}

function normalizeState(nextState) {
  const managers = Array.isArray(nextState.managers)
    ? nextState.managers.map((manager) => ({
      ...manager,
      showOnTimeline: Boolean(manager.showOnTimeline)
    }))
    : [];
  const items = Array.isArray(nextState.items)
    ? nextState.items.map((item) => ({
      ...item,
      startDate: normalizeIsoDate(item.startDate) || item.startDate,
      endDate: normalizeIsoDate(item.endDate) || normalizeIsoDate(item.startDate) || item.endDate
    }))
    : [];
  return {
    ...nextState,
    settings: {
      quarterStartMonth: 1,
      quarterBaseColor: "#38c3e6",
      defaultViewStart: "",
      defaultViewEnd: "",
      holidays: [],
      ...(nextState.settings || {}),
      holidays: Array.isArray(nextState.settings?.holidays) ? nextState.settings.holidays : []
    },
    engineers: Array.isArray(nextState.engineers)
      ? nextState.engineers.map((engineer) => ({
        ...engineer,
        managerId: engineer.managerId
          || items.find((item) => item.engineerId === engineer.id)?.managerId
          || managers[0]?.id
          || ""
      }))
      : [],
    items,
    initiatives: Array.isArray(nextState.initiatives)
      ? nextState.initiatives.map((initiative) => {
        const { managerId, ...rest } = initiative;
        return rest;
      })
      : []
  };
}

function normalizeIsoDate(value) {
  if (!value) {
    return "";
  }
  const match = String(value).trim().match(/^(\d{1,4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return "";
  }
  const normalized = `${match[1].padStart(4, "0")}-${match[2]}-${match[3]}`;
  const parsed = new Date(`${normalized}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  const year = parsed.getFullYear();
  if (year < 2000 || year > 2100) {
    return "";
  }
  const month = String(parsed.getMonth() + 1).padStart(2, "0");
  const day = String(parsed.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}` === normalized ? normalized : "";
}

function respondJson(res, code, payload) {
  res.writeHead(code, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(payload));
}

function queuePersist() {
  state.meta.revision += 1;
  state.meta.updatedAt = new Date().toISOString();
  const serialized = JSON.stringify(state, null, 2);
  persistQueue = persistQueue.then(() => fsp.writeFile(DATA_FILE, serialized, "utf8"));
  return persistQueue;
}

function broadcast(kind = "state") {
  const payload = `event: ${kind}\ndata: ${JSON.stringify({
    revision: state.meta.revision,
    updatedAt: state.meta.updatedAt
  })}\n\n`;

  for (const client of sseClients) {
    client.write(payload);
  }
}

function upsertEntity(collectionName, entity) {
  const collection = state[collectionName];
  const nextEntity = {
    ...entity,
    id: entity.id || crypto.randomUUID(),
    updatedAt: new Date().toISOString()
  };
  const existingIndex = collection.findIndex((entry) => entry.id === nextEntity.id);
  if (existingIndex >= 0) {
    collection[existingIndex] = { ...collection[existingIndex], ...nextEntity };
  } else {
    collection.push(nextEntity);
  }
  return nextEntity;
}

function deleteEntity(collectionName, id) {
  const collection = state[collectionName];
  const index = collection.findIndex((entry) => entry.id === id);
  if (index >= 0) {
    collection.splice(index, 1);
  }

  if (collectionName === "managers") {
    state.items = state.items.filter((item) => item.managerId !== id);
    state.items = state.items.filter((item) => item.managerTimelineId !== id);
    state.items = state.items.filter((item) => item.unassignedManagerId !== id);
    state.views = state.views.filter((view) => view.ownerManagerId !== id);
  }

  if (collectionName === "engineers") {
    state.items = state.items.filter((item) => item.engineerId !== id);
  }

  if (collectionName === "initiatives") {
    state.items = state.items.filter((item) => item.initiativeId !== id);
  }

  if (collectionName === "itemTypes") {
    state.items = state.items.filter((item) => item.typeId !== id);
  }
}

function applyCommand(command) {
  const { type, payload = {} } = command;
  switch (type) {
    case "upsert_manager":
      return upsertEntity("managers", payload.manager);
    case "upsert_engineer":
      return upsertEntity("engineers", payload.engineer);
    case "upsert_initiative":
      return upsertEntity("initiatives", normalizeState({ initiatives: [payload.initiative] }).initiatives[0]);
    case "upsert_item_type":
      return upsertEntity("itemTypes", payload.itemType);
    case "upsert_item":
      return upsertEntity("items", payload.item);
    case "delete_entity":
      deleteEntity(payload.collectionName, payload.id);
      return { id: payload.id };
    case "upsert_view":
      return upsertEntity("views", payload.view);
    case "delete_view":
      deleteEntity("views", payload.id);
      return { id: payload.id };
    case "set_settings":
      state.settings = {
        ...state.settings,
        ...payload.settings,
        updatedAt: new Date().toISOString()
      };
      return state.settings;
    case "replace_state":
      state = normalizeState(payload.state);
      state.meta = state.meta || {};
      state.meta.revision = Number(state.meta.revision || 1);
      state.meta.updatedAt = new Date().toISOString();
      return state;
    default:
      throw new Error(`Unknown command type: ${type}`);
  }
}

async function handleCommand(req, res) {
  let body = "";
  req.on("data", (chunk) => {
    body += chunk;
  });

  req.on("end", async () => {
    try {
      const payload = body ? JSON.parse(body) : {};
      applyCommand(payload.command);
      await queuePersist();
      broadcast();
      respondJson(res, 200, { ok: true, state });
    } catch (error) {
      respondJson(res, 400, { ok: false, error: error.message });
    }
  });
}

function serveEvents(req, res) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "Access-Control-Allow-Origin": "*"
  });
  res.write(`event: connected\ndata: ${JSON.stringify({
    revision: state.meta.revision,
    updatedAt: state.meta.updatedAt
  })}\n\n`);
  sseClients.add(res);
  req.on("close", () => {
    sseClients.delete(res);
  });
}

async function serveStatic(res, requestPath) {
  const normalizedPath = requestPath === "/" ? "/index.html" : requestPath;
  const safePath = path.normalize(normalizedPath).replace(/^(\.\.[/\\])+/, "");
  const target = path.join(PUBLIC_DIR, safePath);

  if (!target.startsWith(PUBLIC_DIR)) {
    respondJson(res, 403, { error: "Forbidden" });
    return;
  }

  try {
    const stat = await fsp.stat(target);
    if (!stat.isFile()) {
      respondJson(res, 404, { error: "Not found" });
      return;
    }

    const ext = path.extname(target).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    fs.createReadStream(target).pipe(res);
  } catch {
    respondJson(res, 404, { error: "Not found" });
  }
}

async function start() {
  await loadState();

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const method = req.method === "HEAD" ? "GET" : req.method;

    if (method === "GET" && url.pathname === "/api/state") {
      respondJson(res, 200, { state });
      return;
    }

    if (method === "GET" && url.pathname === "/api/events") {
      serveEvents(req, res);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/command") {
      handleCommand(req, res);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/reset") {
      const seed = await fsp.readFile(SEED_FILE, "utf8");
      state = normalizeState(JSON.parse(seed));
      state.meta.revision = Number(state.meta.revision || 1);
      await queuePersist();
      broadcast("reset");
      respondJson(res, 200, { ok: true, state });
      return;
    }

    if (method === "GET") {
      await serveStatic(res, url.pathname);
      return;
    }

    respondJson(res, 405, { error: "Method not allowed" });
  });

  server.listen(PORT, HOST, () => {
    console.log(`Engineering roadmap POC running on http://localhost:${PORT}`);
    console.log(`Network access: http://${getLocalAddress()}:${PORT}`);
  });
}

function getLocalAddress() {
  const interfaces = require("node:os").networkInterfaces();
  for (const values of Object.values(interfaces)) {
    for (const info of values || []) {
      if (info.family === "IPv4" && !info.internal) {
        return info.address;
      }
    }
  }
  return HOST;
}

start().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
