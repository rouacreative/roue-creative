"use strict";
var RasmEditorCore = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // src/editor/index.ts
  var index_exports = {};
  __export(index_exports, {
    EditorSession: () => EditorSession,
    ElementDocument: () => ElementDocument,
    OperationController: () => OperationController,
    ProjectRepository: () => ProjectRepository,
    ProjectStore: () => ProjectStore,
    RevisionGate: () => RevisionGate,
    ScenePlanCompiler: () => ScenePlanCompiler,
    boxInkMask: () => boxInkMask,
    createMotionPlan: () => createMotionPlan,
    createOutlineMask: () => createOutlineMask,
    createProjectPlan: () => createProjectPlan,
    createScenePlan: () => createScenePlan,
    decodeMaskRuns: () => decodeMaskRuns,
    decodeOwnership: () => decodeOwnership,
    elementAnalysis: () => elementAnalysis,
    elementProgress: () => elementProgress,
    encodeOwnership: () => encodeOwnership,
    inkComponents: () => inkComponents,
    maskRuns: () => maskRuns,
    normalizedPrompts: () => normalizedPrompts,
    poseAt: () => poseAt,
    projectFrameAt: () => projectFrameAt,
    proposalSeeds: () => proposalSeeds,
    renderFrame: () => renderFrame,
    renderProjectFrame: () => renderProjectFrame,
    revealPhaseAt: () => revealPhaseAt
  });

  // src/editor/operations.ts
  var OperationController = class {
    constructor() {
      __publicField(this, "nextId", 0);
      __publicField(this, "active");
      __publicField(this, "current", Object.freeze({ phase: "idle" }));
      __publicField(this, "listeners", /* @__PURE__ */ new Set());
    }
    get state() {
      return this.current;
    }
    subscribe(listener) {
      this.listeners.add(listener);
      listener(this.current);
      return () => this.listeners.delete(listener);
    }
    publish(state) {
      this.current = Object.freeze(state);
      for (const listener of this.listeners) listener(this.current);
    }
    begin(kind, label, valid = () => true) {
      this.active?.controller.abort();
      const id = ++this.nextId, controller = new AbortController();
      this.active = { id, controller, kind };
      this.publish({ phase: kind, id, label, progress: 0 });
      const isCurrent = () => this.active?.id === id && !controller.signal.aborted && valid();
      const end = () => {
        if (this.active?.id !== id) return;
        this.active = void 0;
        this.publish({ phase: "idle" });
      };
      return {
        id,
        signal: controller.signal,
        isCurrent,
        assertCurrent() {
          if (!isCurrent()) throw new DOMException("Operation superseded or cancelled", "AbortError");
        },
        progress: (value, nextLabel = label) => {
          if (isCurrent()) this.publish({ phase: kind, id, label: nextLabel, progress: Math.max(0, Math.min(1, value)) });
        },
        commit(action) {
          if (!isCurrent()) return false;
          action();
          return true;
        },
        finish: end,
        fail: (error) => {
          if (this.active?.id !== id) return;
          this.active = void 0;
          this.publish({ phase: "error", operation: kind, message: String(error instanceof Error ? error.message : error) });
        },
        cancel() {
          controller.abort();
          end();
        }
      };
    }
    cancel() {
      this.active?.controller.abort();
      this.active = void 0;
      this.publish({ phase: "idle" });
    }
  };
  var RevisionGate = class {
    constructor() {
      __publicField(this, "revisions", /* @__PURE__ */ new WeakMap());
    }
    issue(owner) {
      const generation = (this.revisions.get(owner) ?? 0) + 1;
      this.revisions.set(owner, generation);
      return () => this.revisions.get(owner) === generation;
    }
    invalidate(owner) {
      this.revisions.set(owner, (this.revisions.get(owner) ?? 0) + 1);
    }
  };

  // src/editor/project-store.ts
  var copySettings = (settings) => ({ ...settings, zones: settings.zones.map((zone) => Object.freeze({ ...zone })) });
  function validateScene(scene) {
    if (scene.revealMode !== void 0 && !["direct", "outline-color"].includes(scene.revealMode)) throw Error("Invalid reveal mode.");
    if (!scene.id || !scene.assetId) throw new Error("Scene identity and image asset are required.");
    for (const key of ["duration", "speed", "hold", "handSize", "weight"]) {
      if (!Number.isFinite(scene[key])) throw new Error("Invalid scene setting: " + key);
    }
    if (scene.duration <= 0 || scene.speed <= 0 || scene.hold < 0 || scene.hold > 70) throw new Error("Scene timing is outside its valid range.");
    if (!/^#[a-f\d]{6}$/i.test(scene.paper)) throw new Error("Invalid scene paper color.");
    for (const zone of scene.zones) {
      if (![zone.x, zone.y, zone.w, zone.h].every((v) => Number.isFinite(v) && v >= 0 && v <= 1)) throw new Error("Invalid drawing zone.");
    }
  }
  function freezeState(state) {
    if (state.scenes.length > 300) throw new Error("Project scene limit exceeded.");
    const ids = /* @__PURE__ */ new Set();
    const scenes = state.scenes.map((scene) => {
      validateScene(scene);
      if (ids.has(scene.id)) throw new Error("Duplicate scene identity.");
      ids.add(scene.id);
      const settings = copySettings(scene);
      return Object.freeze({ ...settings, id: scene.id, assetId: scene.assetId, revision: scene.revision, zones: Object.freeze(settings.zones) });
    });
    if (state.selectedId !== null && !ids.has(state.selectedId)) throw new Error("Selected scene does not exist.");
    return Object.freeze({ ...state, scenes: Object.freeze(scenes) });
  }
  var ProjectStore = class {
    constructor() {
      __publicField(this, "state", freezeState({ revision: 0, title: "\u0645\u0634\u0631\u0648\u0639 \u0648\u0627\u064A\u062A \u0628\u0648\u0631\u062F", scenes: [], selectedId: null }));
      __publicField(this, "listeners", /* @__PURE__ */ new Set());
    }
    get snapshot() {
      return this.state;
    }
    subscribe(listener) {
      this.listeners.add(listener);
      return () => this.listeners.delete(listener);
    }
    /** Validate a complete candidate before publishing anything. Failed edits leave state untouched. */
    transact(edit) {
      const candidate = edit(this.state);
      const next = freezeState({ ...candidate, revision: this.state.revision + 1 });
      this.state = next;
      for (const listener of this.listeners) listener(next);
      return next;
    }
    replace(title, scenes, selectedId) {
      this.transact(() => ({ title, scenes, selectedId }));
    }
    updateScene(id, update) {
      if (!this.state.scenes.some((scene) => scene.id === id)) throw new Error("Scene no longer exists.");
      this.transact((current) => ({ ...current, scenes: current.scenes.map((scene) => scene.id === id ? { ...scene, ...update, revision: scene.revision + 1 } : scene) }));
    }
    select(id) {
      this.transact((current) => ({ ...current, selectedId: id }));
    }
  };

  // src/editor/project-repository.ts
  var record = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
  var assetRef = (value) => record(value) && typeof value.assetId === "string";
  function request(value) {
    return new Promise((resolve, reject) => {
      value.onsuccess = () => resolve(value.result);
      value.onerror = () => reject(value.error ?? new Error("Local database request failed."));
    });
  }
  function completed(tx) {
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = tx.onerror = () => reject(tx.error ?? new Error("Local database transaction failed."));
    });
  }
  var isStored = (value) => record(value) && value.storage === "rasm-assets-v1" && record(value.metadata);
  var ProjectRepository = class _ProjectRepository {
    constructor(database) {
      __publicField(this, "database", database);
      __publicField(this, "hashes", /* @__PURE__ */ new WeakMap());
    }
    static async open(name = "rasm-studio", factory = globalThis.indexedDB) {
      if (!factory) throw new Error("Local project storage is unavailable.");
      const opening = factory.open(name, 2);
      opening.onupgradeneeded = () => {
        const db2 = opening.result;
        if (!db2.objectStoreNames.contains("projects")) db2.createObjectStore("projects");
        if (!db2.objectStoreNames.contains("assets")) db2.createObjectStore("assets");
      };
      const db = await new Promise((resolve, reject) => {
        let rejected = false;
        opening.onsuccess = () => {
          if (rejected) opening.result.close();
          else resolve(opening.result);
        };
        opening.onerror = () => {
          rejected = true;
          reject(opening.error ?? new Error("Could not open local project storage."));
        };
        opening.onblocked = () => {
          rejected = true;
          reject(new Error("Close other Rasm tabs before upgrading project storage."));
        };
      });
      db.onversionchange = () => db.close();
      return new _ProjectRepository(db);
    }
    close() {
      this.database.close();
    }
    hash(blob) {
      let pending = this.hashes.get(blob);
      if (!pending) {
        pending = blob.arrayBuffer().then((bytes) => crypto.subtle.digest("SHA-256", bytes)).then((digest) => "sha256-" + Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join(""));
        this.hashes.set(blob, pending);
      }
      return pending;
    }
    async encode(value) {
      if (!record(value) || value.format !== "rasm-studio" || !Array.isArray(value.scenes)) throw new Error("Invalid project snapshot.");
      const assets = [];
      const add = async (value2) => {
        let blob;
        if (value2 instanceof Blob) blob = value2;
        else if (typeof value2 === "string" && value2.startsWith("data:")) blob = await (await fetch(value2)).blob();
        else throw new Error("Project contains an invalid image or audio asset.");
        const id = await this.hash(blob);
        assets.push({ id, blob });
        return { assetId: id };
      };
      const metadata = { ...value, scenes: [] };
      const scenes = [];
      for (const row of value.scenes) {
        if (!record(row)) throw new Error("Invalid scene metadata.");
        const next = { ...row, image: await add(row.image) };
        if (record(row.elements) && record(row.elements.metadata)) next.elements = { metadata: row.elements.metadata, ownership: await add(row.elements.ownership) };
        scenes.push(next);
      }
      metadata.scenes = scenes;
      if (record(value.audio)) {
        const { blob, data, ...audio } = value.audio;
        metadata.audio = { ...audio, asset: await add(blob ?? data) };
      }
      if (value.hand) metadata.hand = await add(value.hand);
      return { stored: { storage: "rasm-assets-v1", metadata }, assets };
    }
    async put(key, value, stillCurrent = () => true) {
      const { stored, assets } = await this.encode(value);
      if (!stillCurrent()) return false;
      const tx = this.database.transaction(["projects", "assets"], "readwrite");
      const done = completed(tx);
      for (const asset of assets) tx.objectStore("assets").put(asset.blob, asset.id);
      tx.objectStore("projects").put(stored, key);
      await done;
      return true;
    }
    async get(key) {
      const tx = this.database.transaction(["projects", "assets"], "readonly"), done = completed(tx);
      const stored = await request(tx.objectStore("projects").get(key));
      if (!isStored(stored)) {
        await done;
        return stored;
      }
      const rows = Array.isArray(stored.metadata.scenes) ? stored.metadata.scenes : [];
      const references = [];
      for (const row of rows) if (record(row) && assetRef(row.image)) references.push(row.image);
      for (const row of rows) if (record(row) && record(row.elements) && assetRef(row.elements.ownership)) references.push(row.elements.ownership);
      const audio = stored.metadata.audio;
      if (record(audio) && assetRef(audio.asset)) references.push(audio.asset);
      if (assetRef(stored.metadata.hand)) references.push(stored.metadata.hand);
      const assets = /* @__PURE__ */ new Map();
      await Promise.all(references.map(async (ref) => {
        const blob = await request(tx.objectStore("assets").get(ref.assetId));
        if (!(blob instanceof Blob)) throw new Error("Project asset is missing: " + ref.assetId);
        assets.set(ref.assetId, blob);
      }));
      await done;
      const result = { ...stored.metadata, scenes: rows.map((row) => record(row) && assetRef(row.image) ? { ...row, image: assets.get(row.image.assetId) } : row) };
      for (const row of result.scenes) {
        if (record(row) && record(row.elements) && assetRef(row.elements.ownership)) row.elements = { ...row.elements, ownership: assets.get(row.elements.ownership.assetId) };
      }
      if (record(audio) && assetRef(audio.asset)) {
        const { asset, ...metadata } = audio;
        result.audio = { ...metadata, blob: assets.get(asset.assetId) };
      }
      if (assetRef(result.hand)) {
        const blob = assets.get(result.hand.assetId);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let binary = "";
        for (let start = 0; start < bytes.length; start += 32768) binary += String.fromCharCode(...bytes.subarray(start, start + 32768));
        result.hand = "data:" + blob.type + ";base64," + btoa(binary);
      }
      return result;
    }
    /** Preserve the exact stored record, including malformed legacy metadata, without decoding or re-encoding assets. */
    async preserve(sourceKey, recoveryKey) {
      if (!recoveryKey.startsWith("recovered-") || sourceKey === recoveryKey) throw new Error("Invalid recovery key.");
      const tx = this.database.transaction("projects", "readwrite"), done = completed(tx), store = tx.objectStore("projects");
      const value = await request(store.get(sourceKey));
      if (value === void 0) {
        await done;
        return false;
      }
      store.put(value, recoveryKey);
      await done;
      return true;
    }
    async listRecoveries() {
      const tx = this.database.transaction("projects", "readonly"), done = completed(tx);
      const store = tx.objectStore("projects");
      const keysRequest = request(store.getAllKeys()), valuesRequest = request(store.getAll());
      const [keys, values] = await Promise.all([keysRequest, valuesRequest]);
      await done;
      return keys.flatMap((key, index) => typeof key === "string" && key.startsWith("recovered-") ? [{ key, value: isStored(values[index]) ? values[index].metadata : values[index] }] : []);
    }
    async remove(key) {
      const tx = this.database.transaction("projects", "readwrite"), done = completed(tx);
      tx.objectStore("projects").delete(key);
      await done;
      await this.collectUnusedAssets();
    }
    /** Only delete binaries unreferenced by every saved project/recovery in the same transaction. */
    async collectUnusedAssets() {
      const tx = this.database.transaction(["projects", "assets"], "readwrite"), done = completed(tx);
      const projects = await request(tx.objectStore("projects").getAll());
      const used = /* @__PURE__ */ new Set();
      const visit = (value) => {
        if (assetRef(value)) {
          used.add(value.assetId);
          return;
        }
        if (Array.isArray(value)) value.forEach(visit);
        else if (record(value)) Object.values(value).forEach(visit);
      };
      projects.forEach(visit);
      await new Promise((resolve, reject) => {
        const cursor = tx.objectStore("assets").openCursor();
        cursor.onerror = () => reject(cursor.error);
        cursor.onsuccess = () => {
          const row = cursor.result;
          if (!row) {
            resolve();
            return;
          }
          if (typeof row.key === "string" && !used.has(row.key)) row.delete();
          row.continue();
        };
      });
      await done;
    }
  };

  // src/editor/session.ts
  var fields = ["revealMode", "name", "duration", "speed", "motionStyle", "elementDirection", "mode", "tone", "side", "hold", "paper", "transition", "sourceHand", "handSize", "weight", "zones"];
  var defaults = { revealMode: "direct", name: "\u0645\u0634\u0647\u062F", duration: 10, speed: 0.2, motionStyle: "smart", elementDirection: "rtl", mode: "original", tone: 4, side: "1", hold: 18, paper: "#ffffff", transition: "cut", sourceHand: "auto", handSize: 100, weight: 1.4, zones: [] };
  var EditorSession = class {
    constructor() {
      __publicField(this, "project", new ProjectStore());
      __publicField(this, "operations", new OperationController());
      __publicField(this, "bindings", /* @__PURE__ */ new WeakMap());
      __publicField(this, "imageIds", /* @__PURE__ */ new WeakMap());
      __publicField(this, "nextId", 0);
      __publicField(this, "title", "\u0645\u0634\u0631\u0648\u0639 \u0648\u0627\u064A\u062A \u0628\u0648\u0631\u062F");
    }
    bind(scene) {
      const existing = this.bindings.get(scene);
      if (existing) return existing;
      const id = "scene-" + ++this.nextId;
      const source = scene.src;
      let assetId = id + "-image";
      if (typeof source === "object" && source !== null) {
        assetId = this.imageIds.get(source) ?? assetId;
        this.imageIds.set(source, assetId);
      }
      const values = Object.fromEntries(fields.map((key) => [key, scene[key] ?? defaults[key]]));
      const binding = { metadata: { ...values, zones: values.zones.map((zone) => ({ ...zone })), id, assetId, revision: 0 } };
      this.bindings.set(scene, binding);
      for (const key of fields) {
        Object.defineProperty(scene, key, {
          enumerable: true,
          configurable: false,
          get: () => {
            binding.metadata = this.project.snapshot.scenes.find((row) => row.id === id) ?? binding.metadata;
            return binding.metadata[key];
          },
          set: (value) => {
            const active = this.project.snapshot.scenes.some((row) => row.id === id);
            const update = { [key]: value };
            if (active) {
              this.project.updateScene(id, update);
              binding.metadata = this.project.snapshot.scenes.find((row) => row.id === id);
            } else binding.metadata = { ...binding.metadata, ...update, revision: binding.metadata.revision + 1 };
          }
        });
      }
      return binding;
    }
    synchronize(scenes, selected, title = this.title) {
      this.title = title;
      const metadata = scenes.map((scene) => {
        const binding = this.bind(scene);
        binding.metadata = this.project.snapshot.scenes.find((row) => row.id === binding.metadata.id) ?? binding.metadata;
        return binding.metadata;
      });
      const selectedId = metadata[selected]?.id ?? null, current = this.project.snapshot;
      if (current.title === title && current.selectedId === selectedId && current.scenes.length === metadata.length && metadata.every((row, i) => row.id === current.scenes[i]?.id && row.revision === current.scenes[i]?.revision)) return;
      this.project.replace(title, metadata, selectedId);
    }
    setTitle(title) {
      this.title = title;
      if (this.project.snapshot.title !== title) this.project.transact((current) => ({ ...current, title }));
    }
    sceneId(scene) {
      return this.bindings.get(scene)?.metadata.id;
    }
  };

  // src/engine-v2/geometry.ts
  function distance(a, b) {
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  }

  // src/engine-v2/reveal-scheduler.ts
  function cumulativeLengths(points) {
    const result = new Float64Array(points.length);
    for (let i = 1; i < points.length; i++) result[i] = result[i - 1] + distance(points[i - 1], points[i]);
    return result;
  }
  function buildTravelSegments(lines) {
    const segments = [];
    let travelled = 0, previous = null;
    for (const line of lines) {
      if (line.points.length < 2) continue;
      const first = line.points[0], cumulative = cumulativeLengths(line.points);
      const begin = travelled, penLift = previous ? distance(previous, first) : 0;
      const draw = begin + penLift, end = draw + Math.max(0.01, cumulative[cumulative.length - 1]);
      segments.push({ line, elementId: line.elementId ?? line.shapeId ?? 0, begin, draw, end, cumulative, previous });
      travelled = end;
      previous = line.points[line.points.length - 1];
    }
    return { segments, totalDistance: travelled };
  }

  // src/editor/scene-plan.ts
  function createScenePlan(metadata, drawing, pixels, handHint = false, handTip = [5, 88]) {
    if (drawing.width <= 0 || drawing.height <= 0) throw new Error("Scene dimensions must be positive.");
    if (metadata.mode === "original" && (!pixels || pixels.order.length !== drawing.width * drawing.height || ![257, 65537].includes(pixels.ends.length))) throw new Error("Scene pixel schedule is not ready.");
    const travel = buildTravelSegments(drawing.lines);
    const timed = (drawing.elements ?? []).filter((element) => element.endDistance > element.startDistance), weighted = timed.some((element) => element.durationWeight !== void 0);
    let elapsed = 0;
    const sum = timed.reduce((total, element) => total + (element.durationWeight ?? 1), 0);
    const elementTiming = weighted ? timed.map((element) => {
      const start = elapsed;
      elapsed += (element.durationWeight ?? 1) / sum;
      return { id: element.id, start, end: elapsed, from: Math.max(0, Math.min(1, element.startDistance / travel.totalDistance)), to: Math.max(0, Math.min(1, element.endDistance / travel.totalDistance)) };
    }) : null;
    if (elementTiming?.length) elementTiming[elementTiming.length - 1].end = 1;
    let elementOwnership = null;
    if (elementTiming?.length) {
      if (drawing.rasterLabels?.length !== drawing.width * drawing.height) throw new Error("Authored scene ownership is not ready.");
      if (elementTiming.length >= 65535) throw new Error("Too many independently timed elements.");
      let maximumLabel = 0;
      for (const component of drawing.components) maximumLabel = Math.max(maximumLabel, component.id);
      const ranks = new Uint16Array(maximumLabel + 1), rankById = new Map(elementTiming.map((window, index) => [window.id, index + 1]));
      for (const element of timed) for (const componentId of element.componentIds) ranks[componentId] = rankById.get(element.id) ?? 0;
      elementOwnership = { labels: drawing.rasterLabels, ranks };
    }
    return Object.freeze({
      schemaVersion: 1,
      sceneId: metadata.id,
      revision: metadata.revision,
      assetId: metadata.assetId,
      width: drawing.width,
      height: drawing.height,
      durationSeconds: metadata.duration / metadata.speed,
      holdFraction: metadata.hold / 100,
      revealMode: metadata.mode === "original" && metadata.revealMode === "outline-color" ? "outline-color" : "direct",
      mode: metadata.mode,
      paper: metadata.paper,
      lineWidth: metadata.weight,
      transition: metadata.transition,
      paths: drawing.lines,
      segments: travel.segments,
      totalDistance: travel.totalDistance,
      pointCount: drawing.length,
      elementTiming,
      elementOwnership,
      pixels,
      hand: Object.freeze({ enabled: metadata.tone !== 2 && metadata.sourceHand !== "present" && (metadata.sourceHand !== "detect" || !handHint), tone: metadata.tone, size: metadata.handSize / 100, side: Number(metadata.side), tip: [...handTip] })
    });
  }
  function createMotionPlan(lines, pointCount) {
    const travel = buildTravelSegments(lines);
    return { segments: travel.segments, totalDistance: travel.totalDistance, pointCount };
  }
  function poseAt(plan, fraction) {
    if (!plan.segments.length) return { target: 0, tip: null, drawing: false };
    const progress = Math.max(0, Math.min(1, Number.isFinite(fraction) ? fraction : 0));
    const travelled = progress * plan.totalDistance;
    let low = 0, high = plan.segments.length - 1;
    while (low < high) {
      const mid = low + high >> 1;
      if (travelled >= plan.segments[mid].end) low = mid + 1;
      else high = mid;
    }
    const segment = plan.segments[low], first = segment.line.points[0];
    if (travelled < segment.draw) {
      const ratio2 = segment.draw > segment.begin ? (travelled - segment.begin) / (segment.draw - segment.begin) : 1;
      const tip = segment.previous ? [segment.previous[0] + (first[0] - segment.previous[0]) * ratio2, segment.previous[1] + (first[1] - segment.previous[1]) * ratio2] : first;
      return { target: segment.line.start ?? 0, tip, drawing: false };
    }
    if (progress === 1) return { target: plan.pointCount, tip: segment.line.points.at(-1) ?? null, drawing: false };
    const along = Math.max(0, travelled - segment.draw), cumulative = segment.cumulative;
    let left = 0, right = cumulative.length - 1;
    while (left < right) {
      const mid = Math.ceil((left + right) / 2);
      if (cumulative[mid] > along) right = mid - 1;
      else left = mid;
    }
    const a = segment.line.points[left], b = segment.line.points[Math.min(left + 1, cumulative.length - 1)];
    const span = cumulative[left + 1] === void 0 ? 0 : cumulative[left + 1] - cumulative[left], ratio = span ? Math.min(1, (along - cumulative[left]) / span) : 0;
    return { target: Math.min(plan.pointCount, (segment.line.start ?? 0) + left + ratio), tip: [a[0] + (b[0] - a[0]) * ratio, a[1] + (b[1] - a[1]) * ratio], drawing: true };
  }
  var ScenePlanCompiler = class {
    constructor() {
      __publicField(this, "cache", /* @__PURE__ */ new WeakMap());
    }
    compile(metadata, drawing, pixels, handHint = false, handTip = [5, 88]) {
      const cached = this.cache.get(drawing);
      if (cached && cached.revision === metadata.revision && cached.id === metadata.id && cached.pixels === pixels && cached.handTip[0] === handTip[0] && cached.handTip[1] === handTip[1]) return cached.plan;
      const plan = createScenePlan(metadata, drawing, pixels, handHint, handTip);
      this.cache.set(drawing, { revision: metadata.revision, id: metadata.id, pixels, handTip: [...handTip], plan });
      return plan;
    }
  };
  function createProjectPlan(plans) {
    let start = 0;
    const scenes = plans.map((plan) => {
      const entry = Object.freeze({ start, end: start + plan.durationSeconds, plan });
      start = entry.end;
      return entry;
    });
    return Object.freeze({ schemaVersion: 1, durationSeconds: start, scenes: Object.freeze(scenes) });
  }
  function projectFrameAt(project, seconds) {
    if (!project.scenes.length) return null;
    const time = Math.max(0, Math.min(project.durationSeconds, Number.isFinite(seconds) ? seconds : 0));
    let index = 0;
    while (index < project.scenes.length - 1 && time >= project.scenes[index].end) index++;
    const entry = project.scenes[index];
    return { index, local: time - entry.start, plan: entry.plan };
  }
  function elementProgress(plan, fraction) {
    const windows = plan.elementTiming;
    if (!windows?.length) return fraction;
    if (fraction >= 1) return 1;
    const window = windows.find((item) => fraction < item.end) ?? windows[windows.length - 1];
    const local = Math.max(0, Math.min(1, (fraction - window.start) / (window.end - window.start)));
    return window.from + (window.to - window.from) * local;
  }

  // src/engine-v2/segmentation.ts
  function median(values) {
    if (!values.length) return 255;
    values.sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)];
  }
  function sampleBackground(pixels, width, height) {
    const samples = [[], [], []];
    const step = Math.max(1, Math.floor(Math.min(width, height) / 180));
    const add = (x, y) => {
      const offset = (y * width + x) * 4;
      if (pixels[offset + 3] < 16) return;
      for (let channel = 0; channel < 3; channel++) samples[channel].push(pixels[offset + channel]);
    };
    for (let x = 0; x < width; x += step) {
      add(x, 0);
      add(x, height - 1);
    }
    for (let y = step; y < height - 1; y += step) {
      add(0, y);
      add(width - 1, y);
    }
    return [median(samples[0]), median(samples[1]), median(samples[2])];
  }
  function buildForegroundMask(pixels, width, height, options = {}) {
    if (pixels.length !== width * height * 4) throw new TypeError("RGBA buffer size does not match raster dimensions.");
    const background = sampleBackground(pixels, width, height);
    const threshold = options.colorThreshold ?? 26;
    const mask = new Uint8Array(width * height);
    let count = 0;
    for (let p = 0, q = 0; p < mask.length; p++, q += 4) {
      if (pixels[q + 3] < 16) continue;
      const dr = pixels[q] - background[0], dg = pixels[q + 1] - background[1], db = pixels[q + 2] - background[2];
      const colourDistance = Math.hypot(dr * 0.92, dg, db * 0.92);
      const channelContrast = Math.max(Math.abs(dr), Math.abs(dg), Math.abs(db));
      if (colourDistance >= threshold || channelContrast >= threshold * 1.55) {
        mask[p] = 1;
        count++;
      }
    }
    return { mask, background, density: count / Math.max(1, mask.length) };
  }

  // src/editor/reveal-style.ts
  var radius = 7;
  var gaussian = Float64Array.from({ length: radius * 2 + 1 }, (_, i) => Math.exp(-((i - radius) ** 2) / (2 * 2.6 ** 2)));
  var gaussianSum = gaussian.reduce((sum, value) => sum + value, 0);
  for (let i = 0; i < gaussian.length; i++) gaussian[i] /= gaussianSum;
  function createOutlineMask(pixels, width, height) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || pixels.length !== width * height * 4) throw Error("Invalid outline source.");
    const foreground = buildForegroundMask(pixels, width, height).mask, gray = new Uint8Array(width * height), horizontal = new Float32Array(gray.length), mask = new Uint8Array(gray.length);
    for (let p = 0; p < gray.length; p++) gray[p] = Math.round(pixels[p * 4] * 0.299 + pixels[p * 4 + 1] * 0.587 + pixels[p * 4 + 2] * 0.114);
    const row = new Float32Array(width + radius * 2);
    for (let y = 0; y < height; y++) {
      const at = y * width;
      for (let x = 0; x < row.length; x++) row[x] = gray[at + Math.max(0, Math.min(width - 1, x - radius))];
      for (let x = 0; x < width; x++) {
        let mean = 0;
        for (let k = 0; k < gaussian.length; k++) mean += row[x + k] * gaussian[k];
        horizontal[at + x] = mean;
      }
    }
    const column = new Float32Array(height + radius * 2);
    for (let x = 0; x < width; x++) {
      for (let y = 0; y < column.length; y++) column[y] = horizontal[Math.max(0, Math.min(height - 1, y - radius)) * width + x];
      for (let y = 0; y < height; y++) {
        const p = y * width + x;
        if (!foreground[p]) continue;
        let mean = 0;
        for (let k = 0; k < gaussian.length; k++) mean += column[y + k] * gaussian[k];
        if (gray[p] <= Math.round(mean) - 10) mask[p] = 1;
      }
    }
    return mask;
  }
  function revealPhaseAt(plan, fraction) {
    const clamped = Math.max(0, Math.min(1, fraction));
    if (plan.revealMode !== "outline-color") {
      const progress2 = elementProgress(plan, clamped);
      return { progress: progress2, outline: progress2, color: progress2 };
    }
    if (clamped >= 1) return { progress: 1, outline: 1, color: 1 };
    const window = plan.elementTiming?.find((w) => clamped < w.end) ?? { id: void 0, start: 0, end: 1, from: 0, to: 1 };
    const local = (clamped - window.start) / (window.end - window.start), span = window.to - window.from;
    if (local < 0.6) {
      const progress2 = window.from + span * local / 0.6;
      return { progress: progress2, outline: progress2, color: window.from };
    }
    const fill = (local - 0.6) / 0.4, first = plan.segments.find((segment) => window.id === void 0 || segment.elementId === window.id);
    const fillFrom = Math.min(window.to, Math.max(window.from, (first?.draw ?? window.from * plan.totalDistance) / plan.totalDistance));
    if (fill < 0.08) {
      const t = Math.max(0, fill / 0.08);
      return { progress: fillFrom, outline: window.to, color: window.from, transfer: { from: window.to, to: fillFrom, ratio: t * t * (3 - 2 * t) } };
    }
    const progress = fillFrom + (window.to - fillFrom) * (fill - 0.08) / 0.92;
    return { progress, outline: window.to, color: progress };
  }

  // src/editor/frame-renderer.ts
  function pointAt(points, position) {
    const p = Math.max(0, Math.min(points.length - 1, position)), i = Math.floor(p), f = p - i, a = points[i], b = points[Math.min(points.length - 1, i + 1)];
    return f ? [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f] : a;
  }
  function drawPath(context, points, end, color, width) {
    if (points.length < 2 || end <= 0) return;
    context.beginPath();
    context.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < end && i < points.length; i++) context.lineTo(points[i][0], points[i][1]);
    const last = pointAt(points, end);
    context.lineTo(last[0], last[1]);
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineJoin = context.lineCap = "round";
    context.stroke();
  }
  function drawVectorHand(c, x, y, scale, tone, side) {
    const skin = tone === 1 ? "#986642" : "#e6af89";
    c.save();
    c.translate(x, y);
    c.scale(scale * side, scale);
    c.rotate(-0.12);
    c.fillStyle = "#273c31";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(4, -10);
    c.lineTo(42, -46);
    c.quadraticCurveTo(46, -48, 49, -42);
    c.lineTo(9, -5);
    c.closePath();
    c.fill();
    c.fillStyle = skin;
    c.strokeStyle = "#765544";
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(22, -18);
    c.bezierCurveTo(15, -20, 10, -15, 13, -11);
    c.quadraticCurveTo(19, -7, 31, -13);
    c.quadraticCurveTo(25, -5, 31, 0);
    c.quadraticCurveTo(40, 9, 54, 13);
    c.lineTo(79, 34);
    c.lineTo(99, 11);
    c.lineTo(74, -7);
    c.quadraticCurveTo(64, -23, 52, -31);
    c.quadraticCurveTo(43, -37, 36, -32);
    c.lineTo(20, -23);
    c.quadraticCurveTo(15, -16, 22, -18);
    c.fill();
    c.stroke();
    drawPath(c, [[22, -18], [35, -22], [42, -18]], 2, "#906c53", 1.4);
    drawPath(c, [[32, -13], [41, -16], [48, -12]], 2, "#906c53", 1.4);
    c.restore();
  }
  function drawHand(plan, target, x, y) {
    if (!plan.hand.enabled) return;
    const c = target.context, scale = Math.min(target.width, target.height) / 425 * plan.hand.size;
    const image = plan.hand.tone === 4 ? target.hands.photo : plan.hand.tone === 3 ? target.hands.custom : void 0;
    if (plan.hand.tone === 3 || plan.hand.tone === 4) {
      if (!image || !image.width || !image.height) return;
      const width = scale * (plan.hand.tone === 4 ? 190 : 112), height = width * image.height / image.width;
      const tip = plan.hand.tone === 4 ? [0.052, 0.15] : [plan.hand.tip[0] / 100, plan.hand.tip[1] / 100];
      c.save();
      c.translate(x, y);
      c.scale(plan.hand.side, 1);
      c.drawImage(image.image, -width * tip[0], -height * tip[1], width, height);
      c.restore();
    } else drawVectorHand(c, x, y, scale, plan.hand.tone, plan.hand.side);
  }
  function renderFrame(plan, seconds, target) {
    const c = target.context, { width: W, height: H } = target;
    if (target.source.width !== plan.width || target.source.height !== plan.height) throw new Error("Source image does not match the scene plan.");
    const local = Math.max(0, Math.min(plan.durationSeconds, Number.isFinite(seconds) ? seconds : 0));
    const drawTime = plan.durationSeconds * (1 - plan.holdFraction), timeFraction = Math.min(1, local / drawTime), phase = revealPhaseAt(plan, timeFraction), fraction = phase.progress;
    let pose = poseAt(plan, fraction);
    if (phase.transfer) {
      const a = poseAt(plan, phase.transfer.from).tip, b = poseAt(plan, phase.transfer.to).tip;
      if (a && b) pose = { ...pose, drawing: false, tip: [a[0] + (b[0] - a[0]) * phase.transfer.ratio, a[1] + (b[1] - a[1]) * phase.transfer.ratio] };
    }
    const layer = target.scratch.context;
    layer.save();
    layer.setTransform(1, 0, 0, 1, 0, 0);
    layer.clearRect(0, 0, plan.width, plan.height);
    if (plan.mode === "original") {
      const schedule = plan.pixels;
      if (!schedule) throw new Error("Pixel reveal schedule is not ready.");
      if (target.sourcePixels.length !== plan.width * plan.height * 4) throw new Error("Invalid source pixel buffer.");
      const output = new Uint32Array(target.scratch.pixels.data.buffer), source = new Uint32Array(target.sourcePixels.buffer, target.sourcePixels.byteOffset, target.sourcePixels.byteLength / 4);
      output.fill(0);
      const resolution = schedule.ends.length - 1;
      const countAt = (progress) => schedule.ends[Math.min(resolution, Math.max(0, Math.floor(resolution * progress)))];
      const ownership = plan.elementOwnership, windows = plan.elementTiming;
      if (ownership && windows?.length) {
        if (ownership.labels.length !== plan.width * plan.height) throw Error("Authored pixel ownership does not match the scene.");
        const activeIndex = timeFraction >= 1 ? windows.length : windows.findIndex((window) => timeFraction < window.end), activeRank = activeIndex + 1;
        const outlineColor = plan.revealMode === "outline-color", outlineCount = countAt(phase.outline), colorCount = countAt(phase.color);
        if (outlineColor && target.outlineMask?.length !== plan.width * plan.height) throw Error("Outline resources are not ready.");
        const fullyOutlined = outlineColor && activeIndex < windows.length && phase.outline >= windows[activeIndex].to;
        const currentColorStarted = !outlineColor || activeIndex >= windows.length || phase.color > windows[activeIndex].from;
        const black = new Uint32Array(new Uint8Array([32, 32, 32, 255]).buffer)[0];
        for (let i = 0; i < schedule.order.length; i++) {
          const pixel = schedule.order[i], rank = ownership.ranks[ownership.labels[pixel]] ?? 0;
          if (rank === 0 && timeFraction < 1) continue;
          if (rank > 0 && rank < activeRank) {
            output[pixel] = source[pixel];
            continue;
          }
          if (rank > activeRank) continue;
          if (i < colorCount && (rank === 0 || currentColorStarted)) output[pixel] = source[pixel];
          else if (outlineColor && target.outlineMask[pixel] && (i < outlineCount || rank === activeRank && fullyOutlined)) output[pixel] = black;
        }
      } else if (plan.revealMode === "outline-color") {
        if (target.outlineMask?.length !== plan.width * plan.height) throw Error("Outline resources are not ready.");
        const outlineCount = countAt(phase.outline), colorCount = countAt(phase.color), black = new Uint32Array(new Uint8Array([32, 32, 32, 255]).buffer)[0];
        for (let i = 0; i < Math.max(outlineCount, colorCount); i++) {
          const pixel = schedule.order[i];
          if (i < colorCount) output[pixel] = source[pixel];
          else if (target.outlineMask[pixel]) output[pixel] = black;
        }
      } else {
        const count = countAt(fraction);
        for (let i = 0; i < count; i++) {
          const pixel = schedule.order[i];
          output[pixel] = source[pixel];
        }
      }
      layer.putImageData(target.scratch.pixels, 0, 0);
    } else {
      for (const path of plan.paths) {
        const begin = path.start ?? 0;
        if (pose.target <= begin) break;
        drawPath(layer, path.points, Math.min(path.points.length - 1, pose.target - begin), plan.mode === "color" ? path.color ?? "#29362e" : "#29362e", plan.lineWidth);
      }
    }
    layer.restore();
    const scale = Math.min(W / plan.width, H / plan.height) * 0.96, ox = (W - scale * plan.width) / 2, oy = (H - scale * plan.height) / 2;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.fillStyle = plan.paper;
    c.fillRect(0, 0, W, H);
    c.save();
    c.translate(ox, oy);
    c.scale(scale, scale);
    c.drawImage(target.scratch.image, 0, 0);
    if (plan.mode === "fill" && fraction === 1) {
      c.globalAlpha = plan.holdFraction === 0 ? 1 : Math.min(1, (local - drawTime) / Math.min(0.6, plan.durationSeconds * plan.holdFraction));
      c.drawImage(target.source.image, 0, 0);
      c.globalAlpha = 1;
    }
    c.restore();
    if (pose.tip && (timeFraction < 1 || plan.mode !== "original")) drawHand(plan, target, ox + pose.tip[0] * scale, oy + pose.tip[1] * scale);
    if (plan.transition === "fade") {
      c.globalAlpha = Math.max(0, 1 - (plan.durationSeconds - local) / Math.min(0.45, plan.durationSeconds * 0.22));
      c.fillStyle = plan.paper;
      c.fillRect(0, 0, W, H);
    }
    c.restore();
  }
  function renderProjectFrame(project, seconds, targetFor) {
    const frame = projectFrameAt(project, seconds);
    if (frame) renderFrame(frame.plan, frame.local, targetFor(frame.plan));
  }

  // src/editor/elements.ts
  var clone = (s) => ({ ...s, items: s.items.map((i) => ({ ...i })), owners: s.owners.slice() });
  var ElementDocument = class {
    constructor(width, height, labels, saved) {
      __publicField(this, "current");
      __publicField(this, "past", []);
      __publicField(this, "future", []);
      __publicField(this, "foreground");
      __publicField(this, "nextIdentity", 1);
      __publicField(this, "serial", 0);
      if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || labels.length !== width * height) throw Error("Invalid element canvas.");
      this.foreground = Uint8Array.from(labels, (v) => v ? 1 : 0);
      this.current = saved ? clone(saved) : { version: 1, width, height, revision: 0, nextKey: 1, items: [], owners: new Uint16Array(width * height) };
      if (this.current.width !== width || this.current.height !== height) throw Error("Element canvas does not match source.");
      this.validate(this.current);
      this.nextIdentity = this.current.nextKey;
      this.serial = this.current.revision;
    }
    validate(s) {
      if (!Number.isInteger(s.revision) || s.revision < 0 || s.version !== 1 || s.owners.length !== this.foreground.length || s.items.length > 200 || !Number.isInteger(s.nextKey) || s.nextKey < 1 || s.nextKey > 65535) throw Error("Invalid element document.");
      const ids = /* @__PURE__ */ new Set(), keys = /* @__PURE__ */ new Set();
      for (const item of s.items) {
        if (!item.id || ids.has(item.id) || !Number.isInteger(item.key) || item.key < 1 || item.key >= s.nextKey || keys.has(item.key) || typeof item.name !== "string" || item.name.length > 120 || !Number.isFinite(item.duration) || item.duration <= 0 || item.duration > 1e6) throw Error("Invalid element metadata.");
        ids.add(item.id);
        keys.add(item.key);
      }
      for (let p = 0; p < s.owners.length; p++) if (s.owners[p] && (!this.foreground[p] || !keys.has(s.owners[p]))) throw Error("Invalid element pixel ownership.");
    }
    get snapshot() {
      return clone(this.current);
    }
    get canUndo() {
      return this.past.length > 0;
    }
    get canRedo() {
      return this.future.length > 0;
    }
    edit(action) {
      const next = clone(this.current);
      action(next);
      next.revision = this.serial + 1;
      this.validate(next);
      this.serial = next.revision;
      this.nextIdentity = Math.max(this.nextIdentity, next.nextKey);
      this.past.push(this.current);
      if (this.past.length > 10) this.past.shift();
      this.future = [];
      this.current = next;
    }
    undo() {
      const previous = this.past.pop();
      if (previous) {
        this.future.push(this.current);
        this.current = { ...previous, nextKey: this.nextIdentity, revision: ++this.serial };
      }
    }
    redo() {
      const next = this.future.pop();
      if (next) {
        this.past.push(this.current);
        this.current = { ...next, nextKey: this.nextIdentity, revision: ++this.serial };
      }
    }
    item(s, id) {
      const item = s.items.find((i) => i.id === id);
      if (!item) throw Error("Element no longer exists.");
      return item;
    }
    checkMask(mask) {
      if (mask.length !== this.foreground.length) throw Error("Mask dimensions do not match source.");
    }
    add(mask, name = "\u0639\u0646\u0635\u0631 \u062C\u062F\u064A\u062F", replace = false) {
      this.checkMask(mask);
      let id = "";
      this.edit((s) => {
        if (s.nextKey >= 65535) throw Error("Element identity limit reached.");
        const key = s.nextKey++;
        id = "element-" + key;
        let count = 0;
        for (let p = 0; p < mask.length; p++) if (mask[p] && this.foreground[p] && (replace || !s.owners[p])) {
          s.owners[p] = key;
          count++;
        }
        if (!count) throw Error("\u0644\u0627 \u062A\u0648\u062C\u062F \u0645\u0633\u0627\u062D\u0629 \u062C\u062F\u064A\u062F\u0629 \u0644\u0647\u0630\u0627 \u0627\u0644\u0639\u0646\u0635\u0631. \u0642\u062F \u064A\u0643\u0648\u0646 \u0645\u063A\u0637\u0649 \u0628\u0639\u0646\u0635\u0631 \u0633\u0628\u0642 \u0627\u0639\u062A\u0645\u0627\u062F\u0647.");
        s.items.push({ id, key, name: name.slice(0, 120), duration: 1 });
      });
      return id;
    }
    rename(id, name) {
      this.edit((s) => {
        const item = this.item(s, id);
        s.items[s.items.indexOf(item)] = { ...item, name: name.trim().slice(0, 120) || "\u0639\u0646\u0635\u0631" };
      });
    }
    setDuration(id, duration) {
      this.edit((s) => {
        const item = this.item(s, id);
        s.items[s.items.indexOf(item)] = { ...item, duration };
      });
    }
    move(id, delta) {
      if (!Number.isInteger(delta)) throw Error("Invalid element movement.");
      this.edit((s) => {
        const item = this.item(s, id), index = s.items.indexOf(item), to = Math.max(0, Math.min(s.items.length - 1, index + delta));
        s.items.splice(index, 1);
        s.items.splice(to, 0, item);
      });
    }
    remove(id) {
      this.edit((s) => {
        const item = this.item(s, id);
        s.items = s.items.filter((i) => i !== item);
        for (let p = 0; p < s.owners.length; p++) if (s.owners[p] === item.key) s.owners[p] = 0;
      });
    }
    merge(ids) {
      if (ids.length < 2 || new Set(ids).size !== ids.length) throw Error("Select at least two different elements.");
      let target = "";
      this.edit((s) => {
        const chosen = ids.map((id) => this.item(s, id)), keep = chosen[0], keys = new Set(chosen.map((i) => i.key));
        target = keep.id;
        s.items = s.items.map((i) => i === keep ? { ...i, duration: chosen.reduce((sum, item) => sum + item.duration, 0) } : i);
        s.items = s.items.filter((i) => i.id === keep.id || !keys.has(i.key));
        for (let p = 0; p < s.owners.length; p++) if (keys.has(s.owners[p])) s.owners[p] = keep.key;
      });
      return target;
    }
    split(id, mask) {
      this.checkMask(mask);
      let created = "";
      this.edit((s) => {
        const old = this.item(s, id);
        let selected = 0, remaining = 0;
        for (let p = 0; p < mask.length; p++) if (s.owners[p] === old.key) {
          if (mask[p]) selected++;
          else remaining++;
        }
        if (!selected || !remaining) throw Error("\u062D\u062F\u0651\u062F \u062C\u0632\u0621\u064B\u0627 \u0645\u0646 \u0627\u0644\u0639\u0646\u0635\u0631\u060C \u0648\u0644\u064A\u0633 \u0627\u0644\u0639\u0646\u0635\u0631 \u0643\u0644\u0647.");
        const key = s.nextKey++;
        created = "element-" + key;
        const index = s.items.indexOf(old), fraction = selected / (selected + remaining);
        s.items[index] = { ...old, duration: old.duration * (1 - fraction) };
        s.items.splice(index + 1, 0, { id: created, key, name: (old.name + " \xB7 \u062C\u0632\u0621").slice(0, 120), duration: old.duration * fraction });
        for (let p = 0; p < mask.length; p++) if (mask[p] && s.owners[p] === old.key) s.owners[p] = key;
      });
      return created;
    }
    paint(id, mask, mode) {
      this.checkMask(mask);
      this.edit((s) => {
        const key = this.item(s, id).key;
        for (let p = 0; p < mask.length; p++) if (mask[p] && this.foreground[p]) {
          if (mode === "add") s.owners[p] = key;
          else if (s.owners[p] === key) s.owners[p] = 0;
        }
      });
    }
    counts() {
      let assigned = 0, unassigned = 0;
      const pixels = /* @__PURE__ */ new Map();
      for (let p = 0; p < this.foreground.length; p++) if (this.foreground[p]) {
        const key = this.current.owners[p];
        if (key) {
          assigned++;
          pixels.set(key, (pixels.get(key) || 0) + 1);
        } else unassigned++;
      }
      return { assigned, unassigned, pixels };
    }
  };
  function elementAnalysis(base, snapshot) {
    const document = new ElementDocument(base.width, base.height, base.rasterLabels, snapshot), s = document.snapshot, { width, height } = base, size = width * height;
    const labels = new Uint32Array(size), queue = new Uint32Array(size), components = [], groups = /* @__PURE__ */ new Map(), ranks = new Map(s.items.map((item, index) => [item.key, index]));
    const remainder = s.nextKey;
    let next = 0;
    for (let seed = 0; seed < size; seed++) {
      if (!base.rasterLabels[seed] || labels[seed]) continue;
      const owner = s.owners[seed], id = ++next;
      let head = 0, tail = 1;
      queue[0] = seed;
      labels[seed] = id;
      let left = seed % width, right = left, top = seed / width | 0, bottom = top;
      while (head < tail) {
        const p = queue[head++], x = p % width, y = p / width | 0;
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const q = ny * width + nx;
          if (!labels[q] && base.rasterLabels[q] && s.owners[q] === owner) {
            labels[q] = id;
            queue[tail++] = q;
          }
        }
      }
      const bounds = { x: left, y: top, width: right - left + 1, height: bottom - top + 1, cx: (left + right) / 2, cy: (top + bottom) / 2 };
      components.push({ id, area: tail, bounds });
      const key = owner || remainder, old = groups.get(key);
      if (old) {
        old.componentIds.push(id);
        old.area += tail;
        const x = Math.min(old.bounds.x, left), y = Math.min(old.bounds.y, top), r = Math.max(old.bounds.x + old.bounds.width, right + 1), b = Math.max(old.bounds.y + old.bounds.height, bottom + 1);
        old.bounds = { x, y, width: r - x, height: b - y, cx: (x + r) / 2, cy: (y + b) / 2 };
      } else groups.set(key, { id: key, area: tail, bounds, componentIds: [id], orderIndex: ranks.get(owner) ?? s.items.length, durationWeight: s.items.find((item) => item.key === owner)?.duration ?? 1 });
    }
    const elements = [...groups.values()].sort((a, b) => a.orderIndex - b.orderIndex);
    return { ...base, rasterLabels: labels, components, elements, authorOrder: true, unassignedElementId: remainder, diagnostics: { ...base.diagnostics, componentCount: components.length, elementCount: elements.length, warnings: [...base.diagnostics.warnings, "Accepted element masks control routing order; unassigned source ink is retained last."] } };
  }
  function encodeOwnership(snapshot) {
    const bytes = new Uint8Array(snapshot.owners.length * 2), view = new DataView(bytes.buffer);
    for (let i = 0; i < snapshot.owners.length; i++) view.setUint16(i * 2, snapshot.owners[i], true);
    return new Blob([bytes], { type: "application/x-rasm-owners" });
  }
  async function decodeOwnership(metadata, blob) {
    const buffer = await blob.arrayBuffer();
    if (buffer.byteLength !== metadata.width * metadata.height * 2) throw Error("Invalid element ownership asset.");
    const view = new DataView(buffer), owners = new Uint16Array(metadata.width * metadata.height);
    for (let i = 0; i < owners.length; i++) owners[i] = view.getUint16(i * 2, true);
    return { ...metadata, owners };
  }
  function decodeMaskRuns(runs, width, height, targetWidth = width, targetHeight = height) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height > 16e6 || runs.length % 2 || runs.length > 8e6) throw Error("Invalid mask runs.");
    const mask = new Uint8Array(width * height);
    let end = 0;
    for (let i = 0; i < runs.length; i += 2) {
      const start = runs[i], length = runs[i + 1];
      if (!Number.isInteger(start) || !Number.isInteger(length) || start < end || length < 1 || start + length > mask.length) throw Error("Invalid mask range.");
      mask.fill(1, start, start + length);
      end = start + length;
    }
    if (width === targetWidth && height === targetHeight) return mask;
    const result = new Uint8Array(targetWidth * targetHeight);
    for (let y = 0; y < targetHeight; y++) for (let x = 0; x < targetWidth; x++) result[y * targetWidth + x] = mask[Math.min(height - 1, Math.floor((y + 0.5) * height / targetHeight)) * width + Math.min(width - 1, Math.floor((x + 0.5) * width / targetWidth))];
    return result;
  }

  // src/editor/proposals.ts
  function inkComponents(foreground, width, height) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width * height > 4e6 || foreground.length !== width * height) throw Error("Invalid foreground dimensions.");
    const labels = new Uint32Array(width * height), queue = new Uint32Array(width * height), components = [];
    for (let start = 0; start < labels.length; start++) {
      if (!foreground[start] || labels[start]) continue;
      const id = components.length + 1;
      let head = 0, tail = 1, left = width, top = height, right = 0, bottom = 0, sx = 0, sy = 0;
      queue[0] = start;
      labels[start] = id;
      while (head < tail) {
        const p = queue[head++], x = p % width, y = Math.floor(p / width);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
        sx += x;
        sy += y;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const q = ny * width + nx;
          if (foreground[q] && !labels[q]) {
            labels[q] = id;
            queue[tail++] = q;
          }
        }
      }
      components.push({ id, area: tail, left, top, right, bottom, x: sx / tail, y: sy / tail });
    }
    const nearest = new Float64Array(components.length).fill(Infinity);
    for (let p = 0; p < labels.length; p++) if (labels[p]) {
      const c = components[labels[p] - 1], x = p % width, y = Math.floor(p / width), distance2 = (x - c.x) ** 2 + (y - c.y) ** 2;
      if (distance2 < nearest[c.id - 1]) {
        nearest[c.id - 1] = distance2;
        queue[c.id - 1] = p;
      }
    }
    for (const c of components) {
      const p = queue[c.id - 1];
      c.x = p % width;
      c.y = Math.floor(p / width);
    }
    return { labels, components };
  }
  function proposalSeeds(foreground, width, height, budget = 96) {
    if (!Number.isInteger(budget) || budget < 1 || budget > 256) throw Error("Invalid prompt budget.");
    const { components } = inkComponents(foreground, width, height), points = [];
    const add = (x, y, kind) => {
      if (points.length < budget && !points.some((p) => (p.x - x) ** 2 + (p.y - y) ** 2 < 16)) points.push({ x, y, kind });
    };
    for (let row = 0; row < 4; row++) for (let col = 0; col < 6; col++) add((col + 0.5) * width / 6, (row + 0.5) * height / 4, "context");
    for (const c of [...components].filter((c2) => c2.area >= 6).sort((a, b) => b.area - a.area)) {
      add(c.x, c.y, "ink");
      if (c.area > 150 && c.right - c.left > 15 && c.bottom - c.top > 15) add((c.left + c.right) / 2, (c.top + c.bottom) / 2, "interior");
    }
    return points;
  }
  function boxInkMask(foreground, width, height, box) {
    if (foreground.length !== width * height || !Object.values(box).every(Number.isFinite)) throw Error("Invalid text selection.");
    const left = Math.max(0, Math.floor(Math.min(box.left, box.right))), right = Math.min(width - 1, Math.ceil(Math.max(box.left, box.right))), top = Math.max(0, Math.floor(Math.min(box.top, box.bottom))), bottom = Math.min(height - 1, Math.ceil(Math.max(box.top, box.bottom))), mask = new Uint8Array(width * height);
    for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) {
      const p = y * width + x;
      if (foreground[p]) mask[p] = 1;
    }
    return mask;
  }
  function maskRuns(mask) {
    const runs = [];
    for (let p = 0; p < mask.length; ) {
      if (!mask[p]) {
        p++;
        continue;
      }
      const start = p;
      while (p < mask.length && mask[p]) p++;
      runs.push(start, p - start);
    }
    return runs;
  }
  function normalizedPrompts(points, width, height, scale) {
    if (!Array.isArray(points) || points.length < 1 || points.length > 64 || !Number.isFinite(scale) || scale <= 0) throw Error("Invalid prompts.");
    const coords = new Float32Array(points.length * 2), labels = new Float32Array(points.length);
    for (const [i, p] of points.entries()) {
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || ![-1, 0, 1, 2, 3].includes(p.label)) throw Error("Invalid prompt.");
      coords[i * 2] = Math.max(0, Math.min(width, p.x)) * scale;
      coords[i * 2 + 1] = Math.max(0, Math.min(height, p.y)) * scale;
      labels[i] = p.label;
    }
    const boxes = points.filter((p) => p.label === 2 || p.label === 3);
    if (boxes.length && (boxes.length !== 2 || boxes[0].label !== 2 || boxes[1].label !== 3)) throw Error("Incomplete box prompt.");
    if (!points.some((p) => p.label === 1) && !boxes.length) throw Error("Select a foreground point or a box first.");
    return { coords, labels };
  }
  return __toCommonJS(index_exports);
})();
//# sourceMappingURL=editor-core.js.map
