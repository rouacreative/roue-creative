"use strict";
var RasmWhiteboardCore = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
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

  // src/engine-v2/index.ts
  var index_exports = {};
  __export(index_exports, {
    ENGINE_VERSION: () => ENGINE_VERSION,
    analyzeAndPlan: () => analyzeAndPlan,
    analyzeRaster: () => analyzeRaster,
    applyToLegacyScene: () => applyToLegacyScene,
    assignPathsToElements: () => assignPathsToElements,
    buildDrawingPlan: () => buildDrawingPlan,
    buildForegroundMask: () => buildForegroundMask,
    buildLegacyRevealInput: () => buildLegacyRevealInput,
    buildLegacyRevealSchedule: () => buildLegacyRevealSchedule,
    buildRevealSchedule: () => buildRevealSchedule,
    createEngineReport: () => createEngineReport,
    createRevealWorkerRequest: () => createRevealWorkerRequest,
    finalizeElements: () => finalizeElements,
    groupComponents: () => groupComponents,
    labelConnectedComponents: () => labelConnectedComponents,
    orderElements: () => orderElements,
    partitionDrawingRegions: () => partitionDrawingRegions,
    routeElementStrokes: () => routeElementStrokes,
    traceComponentOutline: () => traceComponentOutline,
    workerTransferables: () => workerTransferables
  });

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
  function makeBounds(minX, minY, maxX, maxY) {
    return { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
  }
  function labelWithOpenCv(mask, width, height, minArea) {
    const cv = globalThis.cv;
    if (!cv?.Mat || !cv?.connectedComponentsWithStats) return null;
    let source, labelsMat, stats, centroids;
    try {
      source = new cv.Mat(height, width, cv.CV_8UC1);
      source.data.set(mask);
      labelsMat = new cv.Mat();
      stats = new cv.Mat();
      centroids = new cv.Mat();
      const count = cv.connectedComponentsWithStats(source, labelsMat, stats, centroids, 8, cv.CV_32S);
      const labels = new Uint32Array(width * height), components = [];
      const raw = labelsMat.data32S;
      for (let pixel = 0; pixel < labels.length; pixel++) labels[pixel] = raw[pixel] > 0 ? raw[pixel] : 0;
      for (let id = 1; id < count; id++) {
        const offset = id * 5, area = stats.data32S[offset + cv.CC_STAT_AREA];
        if (area < minArea) {
          for (let pixel = 0; pixel < labels.length; pixel++) if (labels[pixel] === id) labels[pixel] = 0;
          continue;
        }
        const x = stats.data32S[offset + cv.CC_STAT_LEFT], y = stats.data32S[offset + cv.CC_STAT_TOP];
        const w = stats.data32S[offset + cv.CC_STAT_WIDTH], h = stats.data32S[offset + cv.CC_STAT_HEIGHT];
        components.push({ id, area, bounds: { x, y, width: w, height: h, cx: x + w / 2, cy: y + h / 2 } });
      }
      return { labels, components, backend: "opencv-connected-components-8" };
    } catch {
      return null;
    } finally {
      for (const value of [source, labelsMat, stats, centroids]) try {
        value?.delete?.();
      } catch {
      }
    }
  }
  function labelConnectedComponents(mask, width, height, minArea = 1) {
    const size = width * height;
    if (mask.length !== size) throw new TypeError("Foreground mask size does not match raster dimensions.");
    const accelerated = labelWithOpenCv(mask, width, height, minArea);
    if (accelerated) return accelerated;
    const labels = new Uint32Array(size), queue = new Uint32Array(size), components = [];
    let nextLabel = 0;
    const dx = [-1, -1, 0, 1, 1, 1, 0, -1], dy = [0, -1, -1, -1, 0, 1, 1, 1];
    for (let seed = 0; seed < size; seed++) {
      if (!mask[seed] || labels[seed]) continue;
      const id = ++nextLabel;
      let head = 0, tail = 0, minX = width, minY = height, maxX = -1, maxY = -1;
      labels[seed] = id;
      queue[tail++] = seed;
      while (head < tail) {
        const pixel = queue[head++], x = pixel % width, y = pixel / width | 0;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
        for (let direction = 0; direction < 8; direction++) {
          const nx = x + dx[direction], ny = y + dy[direction];
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const neighbour = ny * width + nx;
          if (mask[neighbour] && labels[neighbour] === 0) {
            labels[neighbour] = id;
            queue[tail++] = neighbour;
          }
        }
      }
      if (tail >= minArea) components.push({ id, area: tail, bounds: makeBounds(minX, minY, maxX, maxY) });
      else for (let i = 0; i < tail; i++) labels[queue[i]] = 0;
    }
    return { labels, components, backend: "connected-components-8" };
  }
  function encloses(outer, inner) {
    const paddingX = Math.max(1, outer.width * 0.025), paddingY = Math.max(1, outer.height * 0.025);
    return outer.width >= inner.width * 1.35 && outer.height >= inner.height * 1.35 && inner.x >= outer.x + paddingX && inner.y >= outer.y + paddingY && inner.x + inner.width <= outer.x + outer.width - paddingX && inner.y + inner.height <= outer.y + outer.height - paddingY;
  }
  function attachSmallMark(small, large) {
    if (small.area > large.area * 0.22 || isStrokeLike(large.bounds)) return false;
    const a = small.bounds, b = large.bounds;
    const gapX = Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.width, b.x + b.width));
    const gapY = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.height, b.y + b.height));
    const aligned = Math.abs(a.cx - b.cx) <= Math.max(5, b.width * 0.45);
    return a.width <= Math.max(5, b.width * 0.72) && a.height <= Math.max(5, b.height * 0.6) && aligned && gapY <= Math.max(7, b.height * 0.55) && gapX <= Math.max(4, b.width * 0.35);
  }
  function isStrokeLike(bounds) {
    return bounds.width >= bounds.height * 6 || bounds.height >= bounds.width * 6;
  }
  function attachDiacritic(small, large) {
    if (small.area > large.area * 0.8 || isStrokeLike(large.bounds)) return false;
    const a = small.bounds, b = large.bounds;
    const gapY = Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.height, b.y + b.height));
    const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
    return a.width <= Math.max(6, b.width * 1.15) && a.height <= Math.max(6, b.height * 0.9) && gapY <= Math.max(4, a.height * 0.6) && overlapX >= a.width * 0.6;
  }
  function isCanvasDominating(bounds, image) {
    if (!image) return false;
    const area = image.width * image.height;
    return bounds.width >= image.width * 0.25 && bounds.height >= image.height * 0.12 && bounds.width * bounds.height >= area * 0.05;
  }
  function groupComponents(components, image) {
    if (!components.length) return [];
    const parents = components.map((_, index) => index);
    const find = (value) => {
      while (parents[value] !== value) {
        parents[value] = parents[parents[value]];
        value = parents[value];
      }
      return value;
    };
    const join = (a, b) => {
      const left = find(a), right = find(b);
      if (left !== right) parents[right] = left;
    };
    const cellSize = 48;
    const enclosureIndex = /* @__PURE__ */ new Map();
    const attachmentIndex = /* @__PURE__ */ new Map();
    const cellKey = (x, y) => Math.floor(x / cellSize) + ":" + Math.floor(y / cellSize);
    const insert = (index, tier, key, componentIndex) => {
      let cells = index.get(tier);
      if (!cells) {
        cells = /* @__PURE__ */ new Map();
        index.set(tier, cells);
      }
      const bucket = cells.get(key) ?? [];
      bucket.push(componentIndex);
      cells.set(key, bucket);
    };
    const tierFor = (value) => value >= 1 ? Math.floor(Math.log2(value)) : -1;
    components.forEach((component, index) => {
      const b = component.bounds, key = cellKey(b.cx, b.cy);
      insert(enclosureIndex, tierFor(Math.max(b.width, b.height)), key, index);
      insert(attachmentIndex, tierFor(component.area), key, index);
    });
    const visitCandidates = (index, maximumMetric, minX, maxX, minY, maxY, visit) => {
      const maximumTier = tierFor(maximumMetric);
      if (maximumTier < 0) return;
      const minCellX = Math.floor(minX / cellSize), maxCellX = Math.floor(maxX / cellSize);
      const minCellY = Math.floor(minY / cellSize), maxCellY = Math.floor(maxY / cellSize);
      for (let tier = 0; tier <= maximumTier; tier++) {
        const cells = index.get(tier);
        if (!cells) continue;
        for (let cellY = minCellY; cellY <= maxCellY; cellY++) {
          for (let cellX = minCellX; cellX <= maxCellX; cellX++) {
            const candidates = cells.get(cellX + ":" + cellY);
            if (candidates) for (const candidateIndex of candidates) visit(candidateIndex);
          }
        }
      }
    };
    for (let i = 0; i < components.length; i++) {
      const parent = components[i], b = parent.bounds;
      const enclosureLimit = Math.min(b.width, b.height) / 1.35;
      visitCandidates(enclosureIndex, enclosureLimit, b.x, b.x + b.width, b.y, b.y + b.height, (j) => {
        if (i !== j && encloses(b, components[j].bounds)) join(i, j);
      });
      const attachAreaLimit = parent.area * 0.8;
      const rangeX = Math.max(6, b.width * 1.15);
      const rangeY = b.height * 0.5 + Math.max(3, b.height * 0.45) + Math.max(7, b.height * 0.55);
      const dominating = isCanvasDominating(b, image);
      visitCandidates(
        attachmentIndex,
        attachAreaLimit,
        b.cx - rangeX,
        b.cx + rangeX,
        b.cy - rangeY,
        b.cy + rangeY,
        (j) => {
          if (i === j || dominating) return;
          const candidate = components[j];
          if (attachSmallMark(candidate, parent) || attachDiacritic(candidate, parent)) join(i, j);
        }
      );
    }
    const buckets = /* @__PURE__ */ new Map();
    components.forEach((component, index) => {
      const root = find(index), list = buckets.get(root) ?? [];
      list.push(component);
      buckets.set(root, list);
    });
    return [...buckets.values()].map((items) => {
      const bounds = items.slice(1).reduce((current, item) => {
        const b = item.bounds, x = Math.min(current.x, b.x), y = Math.min(current.y, b.y);
        const right = Math.max(current.x + current.width, b.x + b.width), bottom = Math.max(current.y + current.height, b.y + b.height);
        return { x, y, width: right - x, height: bottom - y, cx: (x + right) / 2, cy: (y + bottom) / 2 };
      }, { ...items[0].bounds });
      return { id: 0, componentIds: items.map((item) => item.id), area: items.reduce((sum, item) => sum + item.area, 0), bounds };
    });
  }
  function now() {
    return typeof performance !== "undefined" ? performance.now() : Date.now();
  }
  function analyzeRaster(pixels, width, height, options = {}) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || width < 3 || height < 3) throw new TypeError("Invalid raster dimensions.");
    const started = now();
    const foreground = buildForegroundMask(pixels, width, height, options);
    let { labels, components, backend } = labelConnectedComponents(foreground.mask, width, height, options.minComponentArea ?? 1);
    let effectiveForeground = foreground.density;
    const warnings = [];
    if (foreground.density > 0.72) {
      labels = new Uint32Array(width * height);
      labels.fill(1);
      components = [{ id: 1, area: width * height, bounds: { x: 0, y: 0, width, height, cx: width / 2, cy: height / 2 } }];
      effectiveForeground = 1;
      warnings.push("The source has high foreground density and is treated as one photographic element; semantic segmentation is not assumed.");
    } else if (!components.length) {
      labels = new Uint32Array(width * height);
      labels.fill(1);
      components = [{ id: 1, area: width * height, bounds: { x: 0, y: 0, width, height, cx: width / 2, cy: height / 2 } }];
      effectiveForeground = 1;
      warnings.push("No distinct foreground was detected; the full canvas is retained as one element for diagnostics.");
    }
    let groups = groupComponents(components, { width, height });
    groups.sort((a, b) => a.bounds.cy - b.bounds.cy || b.bounds.cx - a.bounds.cx);
    groups = groups.map((group, index) => ({ ...group, id: index + 1, orderIndex: index }));
    const componentToElement = /* @__PURE__ */ new Map();
    groups.forEach((group) => group.componentIds.forEach((componentId) => componentToElement.set(componentId, group.id)));
    const pixelCount = width * height, foregroundPixels = effectiveForeground >= 1 ? pixelCount : components.reduce((sum, item) => sum + item.area, 0);
    const diagnostics = {
      engineVersion: "2.0.0",
      phase: "segmentation",
      width,
      height,
      pixelCount,
      foregroundPixels,
      backgroundPixels: pixelCount - foregroundPixels,
      foregroundDensity: effectiveForeground,
      componentCount: components.length,
      elementCount: groups.length,
      inputCenterlinePaths: 0,
      inputContourPaths: 0,
      assignedPaths: 0,
      splitPaths: 0,
      tracedComponents: 0,
      orphanPaths: 0,
      labelsWithoutElements: components.filter((component) => !componentToElement.has(component.id)).length,
      componentsWithoutStrokes: 0,
      rasterPixelsWithoutSeed: 0,
      warnings,
      durationsMs: { segmentation: now() - started }
    };
    return {
      schemaVersion: 2,
      width,
      height,
      rasterLabels: labels,
      components,
      elements: groups.map((group, index) => ({ ...group, orderIndex: index })),
      background: foreground.background,
      foregroundDensity: effectiveForeground,
      backend,
      diagnostics
    };
  }

  // src/engine-v2/geometry.ts
  function distance(a, b) {
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  function boundsOfPoints(points) {
    if (!points.length) return { x: 0, y: 0, width: 0, height: 0, cx: 0, cy: 0 };
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const [x, y] of points) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
  }
  function unionBounds(a, b) {
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
    const right = Math.max(a.x + a.width, b.x + b.width);
    const bottom = Math.max(a.y + a.height, b.y + b.height);
    return { x, y, width: right - x, height: bottom - y, cx: (x + right) / 2, cy: (y + bottom) / 2 };
  }
  function pathLength(points) {
    let length = 0;
    for (let i = 1; i < points.length; i++) length += distance(points[i - 1], points[i]);
    return length;
  }
  function interpolate(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  function simplifyPath(points, tolerance = 0.55) {
    if (points.length <= 2) return points.slice();
    const keep = new Uint8Array(points.length);
    keep[0] = 1;
    keep[points.length - 1] = 1;
    const stack = [[0, points.length - 1]], limit = tolerance * tolerance;
    while (stack.length) {
      const [first, last] = stack.pop();
      const a = points[first], b = points[last];
      const dx = b[0] - a[0], dy = b[1] - a[1], denominator = dx * dx + dy * dy;
      let farthest = limit, index = -1;
      for (let i = first + 1; i < last; i++) {
        const p = points[i];
        let t = denominator ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / denominator : 0;
        t = Math.max(0, Math.min(1, t));
        const ex = p[0] - (a[0] + t * dx), ey = p[1] - (a[1] + t * dy);
        const squared = ex * ex + ey * ey;
        if (squared > farthest) {
          farthest = squared;
          index = i;
        }
      }
      if (index >= 0) {
        keep[index] = 1;
        stack.push([first, index], [index, last]);
      }
    }
    return points.filter((_, i) => keep[i] === 1);
  }
  function simplifyWithPaper(points, tolerance = 0.55) {
    const paper = globalThis.paper;
    try {
      if (paper?.PaperScope) {
        const scope = new paper.PaperScope();
        const path = new scope.Path();
        for (const [x, y] of points) path.add(new scope.Point(x, y));
        path.simplify(Math.max(0.05, tolerance));
        const output = path.segments.map((segment) => [segment.point.x, segment.point.y]);
        path.remove();
        if (output.length >= 2) return output;
      }
    } catch {
    }
    return simplifyPath(points, tolerance);
  }

  // src/engine-v2/path-ownership.ts
  function nearestLabel(labels, width, height, x, y, radius = 4) {
    const ix = Math.max(0, Math.min(width - 1, Math.round(x))), iy = Math.max(0, Math.min(height - 1, Math.round(y)));
    const direct = labels[iy * width + ix];
    if (direct) return direct;
    for (let r = 1; r <= radius; r++) {
      let best = 0, bestDistance = Infinity;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = ix + dx, ny = iy + dy;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const label = labels[ny * width + nx];
        if (!label) continue;
        const squared = dx * dx + dy * dy;
        if (squared < bestDistance) {
          best = label;
          bestDistance = squared;
        }
      }
      if (best) return best;
    }
    return 0;
  }
  function sampleOwnedPath(stroke, strokeId, labels, width, height, componentToElement) {
    const points = stroke.points;
    if (points.length < 2) return [];
    const samples = [];
    for (let segment = 1; segment < points.length; segment++) {
      const a = points[segment - 1], b = points[segment];
      const steps = Math.max(1, Math.ceil(distance(a, b) / 2));
      for (let step = 0; step < steps; step++) {
        const point = interpolate(a, b, step / steps);
        const componentId2 = nearestLabel(labels, width, height, point[0], point[1]);
        samples.push({ point, componentId: componentId2, elementId: componentToElement.get(componentId2) ?? 0 });
      }
    }
    const last = points[points.length - 1], componentId = nearestLabel(labels, width, height, last[0], last[1]);
    samples.push({ point: last, componentId, elementId: componentToElement.get(componentId) ?? 0 });
    void strokeId;
    return samples;
  }
  function assignPathsToElements(paths, labels, width, height, elements, components, source) {
    const componentToElement = /* @__PURE__ */ new Map();
    for (const element of elements) for (const componentId of element.componentIds) componentToElement.set(componentId, element.id);
    const byElement = new Map(elements.map((element) => [element.id, []]));
    const coveredComponents = /* @__PURE__ */ new Set(), orphanPaths = [];
    let assignedPaths = 0, splitPaths = 0;
    for (const [pathIndex, path] of paths.entries()) {
      const pathId = path.id || source + "-" + pathIndex;
      const samples = sampleOwnedPath(path, pathId, labels, width, height, componentToElement);
      const runs = [];
      let current = null;
      for (const sample of samples) {
        if (!sample.elementId) {
          if (current && current.points.length) {
            runs.push(current);
            current = null;
          }
          continue;
        }
        if (!current || current.elementId !== sample.elementId || current.componentId !== sample.componentId) {
          if (current && current.points.length) runs.push(current);
          current = { elementId: sample.elementId, componentId: sample.componentId, points: [sample.point] };
        } else if (distance(current.points[current.points.length - 1], sample.point) > 0.05) current.points.push(sample.point);
      }
      if (current && current.points.length) runs.push(current);
      const useful = runs.filter((run) => run.points.length >= 2 && pathLength(run.points) >= 1.1);
      if (!useful.length) {
        orphanPaths.push({ ...path, id: pathId, source });
        continue;
      }
      if (useful.length > 1) splitPaths++;
      for (let runIndex = 0; runIndex < useful.length; runIndex++) {
        const run = useful[runIndex], elementPaths = byElement.get(run.elementId);
        elementPaths.push({
          ...path,
          id: pathId + (useful.length > 1 ? ":" + runIndex : ""),
          points: run.points,
          source,
          componentId: run.componentId,
          elementId: run.elementId
        });
        coveredComponents.add(run.componentId);
        assignedPaths++;
      }
    }
    void components;
    return { byElement, coveredComponents, orphanPaths, assignedPaths, splitPaths };
  }

  // src/engine-v2/outline-tracer.ts
  var NEIGHBOURS = [
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1]
  ];
  function hasNeighbourOutside(labels, width, height, x, y, componentId) {
    for (const [dx, dy] of NEIGHBOURS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= height || labels[ny * width + nx] !== componentId) return true;
    }
    return false;
  }
  function traceComponentOutline(labels, width, height, componentId, bounds, tolerance = 0.45) {
    let startX = -1, startY = -1;
    const left = Math.max(0, Math.floor(bounds.x) - 1), right = Math.min(width - 1, Math.ceil(bounds.x + bounds.width));
    const top = Math.max(0, Math.floor(bounds.y) - 1), bottom = Math.min(height - 1, Math.ceil(bounds.y + bounds.height));
    for (let y = top; y <= bottom && startY < 0; y++) for (let x = left; x <= right; x++) {
      if (labels[y * width + x] === componentId && hasNeighbourOutside(labels, width, height, x, y, componentId)) {
        startX = x;
        startY = y;
        break;
      }
    }
    if (startX < 0) return null;
    const start = [startX, startY], points = [start];
    let currentX = startX, currentY = startY, backDirection = 0;
    let firstNext = -1;
    const maxIterations = Math.min(width * height * 2, Math.max(24, Math.ceil((bounds.width + bounds.height) * 12)));
    for (let iteration = 0; iteration < maxIterations; iteration++) {
      let found = -1, nextX = currentX, nextY = currentY;
      for (let step = 1; step <= 8; step++) {
        const direction = backDirection + step & 7;
        const [dx, dy] = NEIGHBOURS[direction], x = currentX + dx, y = currentY + dy;
        if (x < left || x > right || y < top || y > bottom) continue;
        if (labels[y * width + x] === componentId) {
          found = direction;
          nextX = x;
          nextY = y;
          break;
        }
      }
      if (found < 0) break;
      const nextPixel = nextY * width + nextX;
      if (firstNext < 0) firstNext = nextPixel;
      else if (currentX === startX && currentY === startY && nextPixel === firstNext) break;
      points.push([nextX, nextY]);
      currentX = nextX;
      currentY = nextY;
      backDirection = found + 7 & 7;
      if (currentX === startX && currentY === startY) break;
    }
    const simplified = simplifyWithPaper(points, tolerance);
    if (simplified.length < 2) {
      const cx = startX + 0.5, cy = startY + 0.5;
      return { id: "raster-component-" + componentId, points: [[cx - 0.3, cy], [cx + 0.3, cy]], source: "raster-outline", componentId };
    }
    return { id: "raster-component-" + componentId, points: simplified, source: "raster-outline", componentId };
  }

  // src/engine-v2/route-planner.ts
  function startEndpoint(stroke, reverse) {
    return reverse ? stroke.points[stroke.points.length - 1] : stroke.points[0];
  }
  function buildEndpointTree(items) {
    if (!items.length) return null;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const item of items) {
      minX = Math.min(minX, item.x);
      maxX = Math.max(maxX, item.x);
      minY = Math.min(minY, item.y);
      maxY = Math.max(maxY, item.y);
    }
    const axis = maxX - minX >= maxY - minY ? "x" : "y";
    items.sort((a, b) => a[axis] - b[axis] || a[axis === "x" ? "y" : "x"] - b[axis === "x" ? "y" : "x"]);
    const middle = items.length >> 1, point = items[middle];
    const left = buildEndpointTree(items.slice(0, middle));
    const right = buildEndpointTree(items.slice(middle + 1));
    return {
      ...point,
      left,
      right,
      minX: Math.min(point.x, left?.minX ?? Infinity, right?.minX ?? Infinity),
      maxX: Math.max(point.x, left?.maxX ?? -Infinity, right?.maxX ?? -Infinity),
      minY: Math.min(point.y, left?.minY ?? Infinity, right?.minY ?? Infinity),
      maxY: Math.max(point.y, left?.maxY ?? -Infinity, right?.maxY ?? -Infinity)
    };
  }
  function distanceToBounds(point, node) {
    const dx = point[0] < node.minX ? node.minX - point[0] : point[0] > node.maxX ? point[0] - node.maxX : 0;
    const dy = point[1] < node.minY ? node.minY - point[1] : point[1] > node.maxY ? point[1] - node.maxY : 0;
    return dx * dx + dy * dy;
  }
  function findNearestEndpoint(node, cursor, used, best) {
    if (!node || distanceToBounds(cursor, node) > best.distanceSquared) return;
    while (node.cursor < node.entries.length && used[node.entries[node.cursor].strokeIndex]) node.cursor++;
    const endpoint = node.entries[node.cursor];
    if (endpoint) {
      const dx = cursor[0] - node.x, dy = cursor[1] - node.y;
      const squared = dx * dx + dy * dy;
      if (squared < best.distanceSquared || squared === best.distanceSquared && (endpoint.strokeIndex < best.strokeIndex || endpoint.strokeIndex === best.strokeIndex && !endpoint.reverse && best.reverse)) {
        best.strokeIndex = endpoint.strokeIndex;
        best.reverse = endpoint.reverse;
        best.distanceSquared = squared;
      }
    }
    let first = node.left, second = node.right;
    if (first && second && distanceToBounds(cursor, second) < distanceToBounds(cursor, first)) {
      first = node.right;
      second = node.left;
    }
    findNearestEndpoint(first, cursor, used, best);
    findNearestEndpoint(second, cursor, used, best);
  }
  function routeElementStrokes(strokes, direction) {
    if (strokes.length <= 1) {
      if (!strokes.length) return [];
      const only = strokes[0];
      const a = only.points[0], b = only.points[only.points.length - 1];
      const reverse = direction === "rtl" ? b[0] > a[0] : b[0] < a[0];
      return [reverse ? { ...only, points: only.points.slice().reverse() } : { ...only, points: only.points.slice() }];
    }
    const rtl = direction === "rtl";
    let firstIndex = -1, firstReverse = false, firstScore = Infinity;
    for (let index = 0; index < strokes.length; index++) for (const reverse of [false, true]) {
      const point = startEndpoint(strokes[index], reverse);
      const score = (rtl ? -point[0] : point[0]) * 1e4 + point[1] * 0.01 + index * 1e-7;
      if (score < firstScore) {
        firstScore = score;
        firstIndex = index;
        firstReverse = reverse;
      }
    }
    const endpointMap = /* @__PURE__ */ new Map();
    for (let index = 0; index < strokes.length; index++) {
      const points = strokes[index].points;
      const first2 = points[0], last = points[points.length - 1];
      for (const endpoint of [
        { x: first2[0], y: first2[1], strokeIndex: index, reverse: false },
        { x: last[0], y: last[1], strokeIndex: index, reverse: true }
      ]) {
        const key = endpoint.x + "," + endpoint.y;
        let bucket = endpointMap.get(key);
        if (!bucket) {
          bucket = { x: endpoint.x, y: endpoint.y, entries: [], cursor: 0 };
          endpointMap.set(key, bucket);
        }
        bucket.entries.push(endpoint);
      }
    }
    for (const bucket of endpointMap.values()) {
      bucket.entries.sort((a, b) => a.strokeIndex - b.strokeIndex || Number(a.reverse) - Number(b.reverse));
    }
    const endpointTree = buildEndpointTree([...endpointMap.values()]);
    const used = new Uint8Array(strokes.length);
    used[firstIndex] = 1;
    const ordered = [];
    const first = strokes[firstIndex];
    ordered.push(firstReverse ? { ...first, points: first.points.slice().reverse() } : { ...first, points: first.points.slice() });
    let remaining = strokes.length - 1;
    let cursor = ordered[0].points[ordered[0].points.length - 1];
    while (remaining > 0) {
      const nearest = { strokeIndex: -1, reverse: false, distanceSquared: Infinity };
      findNearestEndpoint(endpointTree, cursor, used, nearest);
      if (nearest.strokeIndex < 0) throw new Error("Unable to route remaining stroke endpoints.");
      const next = strokes[nearest.strokeIndex];
      const routed = nearest.reverse ? { ...next, points: next.points.slice().reverse() } : { ...next, points: next.points.slice() };
      ordered.push(routed);
      used[nearest.strokeIndex] = 1;
      remaining--;
      cursor = routed.points[routed.points.length - 1];
    }
    return ordered;
  }
  function makeRows(items) {
    const sorted = items.slice().sort((a, b) => a.bounds.cy - b.bounds.cy);
    const rows = [];
    for (const item of sorted) {
      const threshold = Math.max(7, Math.min(30, Math.max(10, item.bounds.height) * 0.48));
      let row;
      for (let index = rows.length - 1; index >= 0; index--) {
        const candidate = rows[index];
        const allowed = Math.max(threshold, candidate.height * 0.42);
        const delta = item.bounds.cy - candidate.cy;
        if (delta > allowed) break;
        if (delta >= 0) {
          row = candidate;
          break;
        }
      }
      if (!row) {
        row = { cy: item.bounds.cy, height: item.bounds.height, items: [] };
        rows.push(row);
      }
      row.items.push(item);
      const count = row.items.length;
      row.cy = (row.cy * (count - 1) + item.bounds.cy) / count;
      row.height = Math.max(row.height, item.bounds.height);
    }
    return rows.sort((a, b) => a.cy - b.cy).map((row) => row.items);
  }
  function orderElements(elements, direction, zones = []) {
    const orderedRows = makeRows(elements.map((element) => ({ ...element })));
    const readingOrder = orderedRows.flatMap(
      (row) => row.sort((a, b) => direction === "rtl" ? b.bounds.cx - a.bounds.cx : a.bounds.cx - b.bounds.cx)
    );
    if (!zones.length) return readingOrder;
    const zoneIndex = (element) => {
      if (element.manualZone !== void 0) return element.manualZone;
      const x = element.bounds.cx, y = element.bounds.cy;
      return zones.findIndex(
        (zone) => x >= zone.x && y >= zone.y && x <= zone.x + zone.w && y <= zone.y + zone.h
      );
    };
    return readingOrder.slice().sort((a, b) => {
      const za = zoneIndex(a), zb = zoneIndex(b);
      if (za < 0 && zb < 0) return 0;
      if (za < 0) return 1;
      if (zb < 0) return -1;
      return za - zb;
    });
  }
  function finalizeElements(elements, direction, zones = [], authorOrder) {
    const ranked = new Map(authorOrder?.map((id, index) => [id, index]));
    const ordered = authorOrder ? elements.slice().sort((a, b) => (ranked.get(a.id) ?? Infinity) - (ranked.get(b.id) ?? Infinity)) : orderElements(elements, direction, zones);
    const plans = [], lines = [];
    let pointOffset = 0, travelled = 0, previous = null;
    ordered.forEach((element, orderIndex) => {
      const strokes = routeElementStrokes(element.strokes, direction);
      const startDistance = travelled;
      for (const stroke of strokes) {
        const first = stroke.points[0], last = stroke.points[stroke.points.length - 1];
        if (previous) travelled += distance(previous, first);
        const cumulative = new Float32Array(stroke.points.length);
        for (let index = 1; index < stroke.points.length; index++) {
          cumulative[index] = cumulative[index - 1] + distance(stroke.points[index - 1], stroke.points[index]);
        }
        travelled += cumulative[cumulative.length - 1] || 0;
        const finalized = {
          ...stroke,
          elementId: element.id,
          shapeId: element.id,
          start: pointOffset,
          cumulative
        };
        lines.push(finalized);
        pointOffset += stroke.points.length;
        previous = last;
      }
      plans.push({
        id: element.id,
        componentIds: element.componentIds.slice(),
        bounds: { ...element.bounds },
        area: element.area,
        orderIndex,
        manualZone: element.manualZone,
        durationWeight: element.durationWeight,
        appear: element.appear,
        strokes,
        diagnostics: element.diagnostics,
        startDistance,
        endDistance: travelled
      });
    });
    if (plans.some((plan) => plan.appear)) {
      for (const plan of plans) plan.durationWeight = plan.appear ? 1e-4 : Math.max(plan.endDistance - plan.startDistance, 1e-4);
    }
    return { elements: plans, lines, length: pointOffset, totalDistance: travelled };
  }

  // src/engine-v2/drawing-regions.ts
  function partitionDrawingRegions(analysis, zones) {
    if (!zones.length) return analysis;
    if (zones.length > 80 || zones.some((zone) => ![zone.x, zone.y, zone.w, zone.h].every((v) => Number.isFinite(v) && v >= 0 && v <= 1))) throw new Error("Invalid manual drawing regions.");
    const { width, height, rasterLabels: original } = analysis, size = width * height;
    const region = new Int16Array(size);
    region.fill(-1);
    for (let i = zones.length - 1; i >= 0; i--) {
      const zone = zones[i], x0 = Math.max(0, Math.ceil(zone.x * width)), y0 = Math.max(0, Math.ceil(zone.y * height));
      const x1 = Math.min(width, Math.ceil((zone.x + zone.w) * width)), y1 = Math.min(height, Math.ceil((zone.y + zone.h) * height));
      for (let y = y0; y < y1; y++) region.fill(i, y * width + x0, y * width + x1);
    }
    const oldOwner = /* @__PURE__ */ new Map();
    for (const element of analysis.elements) for (const id of element.componentIds) oldOwner.set(id, element.id);
    const labels = new Uint32Array(size), queue = new Uint32Array(size), components = [], groups = /* @__PURE__ */ new Map();
    let nextComponent = 0;
    for (let seed = 0; seed < size; seed++) {
      if (!original[seed] || labels[seed]) continue;
      const oldId = original[seed], zone = region[seed], id = ++nextComponent;
      let head = 0, tail = 1;
      queue[0] = seed;
      labels[seed] = id;
      let minX = seed % width, maxX = minX, minY = seed / width | 0, maxY = minY;
      while (head < tail) {
        const pixel = queue[head++], x = pixel % width, y = pixel / width | 0;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const neighbor = ny * width + nx;
          if (!labels[neighbor] && original[neighbor] === oldId && region[neighbor] === zone) {
            labels[neighbor] = id;
            queue[tail++] = neighbor;
          }
        }
      }
      const bounds = { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
      const component = { id, area: tail, bounds };
      components.push(component);
      const key = zone >= 0 ? "region:" + zone : "automatic:" + (oldOwner.get(oldId) ?? oldId), group = groups.get(key);
      if (group) {
        group.componentIds.push(id);
        group.area += tail;
        group.bounds = unionBounds(group.bounds, bounds);
      } else groups.set(key, { id: 0, componentIds: [id], area: tail, bounds, orderIndex: 0, manualZone: zone, appear: zone >= 0 && zones[zone].appear === true });
    }
    const elements = [...groups.values()].map((group, index) => ({ ...group, id: index + 1, orderIndex: index }));
    return { ...analysis, rasterLabels: labels, components, elements, diagnostics: { ...analysis.diagnostics, componentCount: components.length, elementCount: elements.length, warnings: [...analysis.diagnostics.warnings, "Author regions split raster ownership; earlier regions take precedence in overlaps."] } };
  }

  // src/engine-v2/planner.ts
  function nearestComponentPixel(labels, width, height, x, y, componentId) {
    const ix = Math.max(0, Math.min(width - 1, Math.round(x)));
    const iy = Math.max(0, Math.min(height - 1, Math.round(y)));
    const direct = iy * width + ix;
    if (labels[direct] === componentId) return direct;
    for (let radius = 1; radius <= 4; radius++) {
      let best = -1, bestDistance = Infinity;
      for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const nx = ix + dx, ny = iy + dy;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const pixel = ny * width + nx;
        if (labels[pixel] !== componentId) continue;
        const squared = dx * dx + dy * dy;
        if (squared < bestDistance) {
          best = pixel;
          bestDistance = squared;
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }
  function measureCenterlineCoverage(labels, width, height, component, strokes) {
    const totalLength = strokes.reduce((sum, stroke) => sum + pathLength(stroke.points), 0);
    if (!(totalLength > 0) || component.area <= 0) return 0;
    const radius = Math.max(2, Math.min(8, component.area / (2 * totalLength)));
    const left = Math.max(0, Math.floor(component.bounds.x));
    const top = Math.max(0, Math.floor(component.bounds.y));
    const right = Math.min(width - 1, Math.ceil(component.bounds.x + component.bounds.width - 1));
    const bottom = Math.min(height - 1, Math.ceil(component.bounds.y + component.bounds.height - 1));
    const localWidth = right - left + 1, localHeight = bottom - top + 1;
    if (localWidth <= 0 || localHeight <= 0) return 0;
    const distances = new Uint8Array(localWidth * localHeight);
    distances.fill(255);
    const queue = new Int32Array(localWidth * localHeight);
    let head = 0, tail = 0;
    const addSeed = (x, y) => {
      const pixel = nearestComponentPixel(labels, width, height, x, y, component.id);
      if (pixel < 0) return;
      const px = pixel % width, py = pixel / width | 0;
      if (px < left || px > right || py < top || py > bottom) return;
      const local = (py - top) * localWidth + px - left;
      if (distances[local] !== 255) return;
      distances[local] = 0;
      queue[tail++] = local;
    };
    for (const stroke of strokes) {
      const points = stroke.points;
      if (points.length < 2) continue;
      for (let index = 1; index < points.length; index++) {
        const a = points[index - 1], b = points[index];
        const steps = Math.max(1, Math.ceil(distance(a, b) / 1.5));
        for (let step = 0; step < steps; step++) {
          const fraction = step / steps;
          addSeed(a[0] + (b[0] - a[0]) * fraction, a[1] + (b[1] - a[1]) * fraction);
        }
      }
      const last = points[points.length - 1];
      addSeed(last[0], last[1]);
    }
    const dx = [-1, -1, 0, 1, 1, 1, 0, -1];
    const dy = [0, -1, -1, -1, 0, 1, 1, 1];
    while (head < tail) {
      const local = queue[head++], currentDistance = distances[local];
      if (currentDistance >= radius) continue;
      const x = local % localWidth, y = local / localWidth | 0;
      for (let direction = 0; direction < 8; direction++) {
        const nx = x + dx[direction], ny = y + dy[direction];
        if (nx < 0 || nx >= localWidth || ny < 0 || ny >= localHeight) continue;
        const global = (top + ny) * width + left + nx;
        if (labels[global] !== component.id) continue;
        const next = ny * localWidth + nx;
        if (distances[next] !== 255) continue;
        distances[next] = currentDistance + 1;
        queue[tail++] = next;
      }
    }
    return Math.min(1, tail / component.area);
  }
  function emptyStrokes(elements) {
    return elements.map((element) => ({
      ...element,
      strokes: [],
      diagnostics: { source: "segmented", tracedComponentIds: [], warnings: [] }
    }));
  }
  function attachOrphanPaths(elements, paths, firstId, remainderId) {
    let nextId = firstId, count = 0;
    if (remainderId !== void 0) {
      const valid = paths.filter((path) => path.points.length >= 2);
      if (!valid.length) return 0;
      let remainder = elements.find((element) => element.id === remainderId);
      if (!remainder) {
        remainder = { id: remainderId, componentIds: [], area: 0, bounds: boundsOfPoints(valid.flatMap((path) => path.points)), orderIndex: elements.length, durationWeight: 0.01, strokes: [], diagnostics: { source: "orphan-path", tracedComponentIds: [], warnings: [] } };
        elements.push(remainder);
      }
      remainder.strokes.push(...valid.map((path) => ({ ...path, source: "orphan", elementId: remainderId, shapeId: remainderId })));
      return valid.length;
    }
    for (const path of paths) {
      if (path.points.length < 2) continue;
      elements.push({
        id: nextId,
        componentIds: [],
        area: 0,
        bounds: boundsOfPoints(path.points),
        orderIndex: nextId,
        strokes: [{ ...path, id: path.id || "orphan-" + nextId, source: "orphan", elementId: nextId }],
        diagnostics: {
          source: "orphan-path",
          tracedComponentIds: [],
          warnings: ["Vector path did not overlap a segmented component; retained as an independent path element."]
        }
      });
      nextId++;
      count++;
    }
    return count;
  }
  function buildDrawingPlan(analysis, centerPaths, contourPaths, options = {}) {
    analysis = analysis.authorOrder ? analysis : partitionDrawingRegions(analysis, options.zones ?? []);
    const direction = options.direction ?? "rtl";
    const motionStyle = options.motionStyle ?? "smart";
    const elements = emptyStrokes(analysis.elements);
    const source = motionStyle === "contour" ? contourPaths : centerPaths.length ? centerPaths : contourPaths;
    const primarySource = motionStyle === "contour" ? "contour" : centerPaths.length ? "centerline" : "contour";
    const primary = assignPathsToElements(source, analysis.rasterLabels, analysis.width, analysis.height, elements, analysis.components, primarySource);
    for (const element of elements) element.strokes.push(...primary.byElement.get(element.id) ?? []);
    let assigned = primary.assignedPaths, split = primary.splitPaths;
    const covered = new Set(primary.coveredComponents);
    if (motionStyle !== "contour" && centerPaths.length && contourPaths.length) {
      const contour = assignPathsToElements(contourPaths, analysis.rasterLabels, analysis.width, analysis.height, elements, analysis.components, "contour");
      let supplementedPaths = 0;
      for (const element of elements) {
        const contourByComponent = /* @__PURE__ */ new Map();
        for (const stroke of contour.byElement.get(element.id) ?? []) {
          if (!Number.isInteger(stroke.componentId)) continue;
          const list = contourByComponent.get(stroke.componentId) ?? [];
          list.push(stroke);
          contourByComponent.set(stroke.componentId, list);
        }
        for (const componentId of element.componentIds) {
          const fallback = contourByComponent.get(componentId) ?? [];
          if (!fallback.length) continue;
          const centerStrokes = element.strokes.filter(
            (stroke) => stroke.componentId === componentId && stroke.source === "centerline"
          );
          const component = analysis.components.find((item) => item.id === componentId);
          const coverage = component && centerStrokes.length ? measureCenterlineCoverage(analysis.rasterLabels, analysis.width, analysis.height, component, centerStrokes) : 0;
          if (!centerStrokes.length || coverage < 0.82) {
            element.strokes.push(...fallback);
            supplementedPaths += fallback.length;
            covered.add(componentId);
            if (centerStrokes.length) element.diagnostics.warnings.push(
              "Contour paths supplemented component " + componentId + " because centreline coverage was only " + Math.round(coverage * 100) + "%."
            );
          }
        }
      }
      assigned += supplementedPaths;
      split += contour.splitPaths;
    }
    let tracedComponents = 0;
    for (const element of elements) for (const componentId of element.componentIds) {
      if (covered.has(componentId) || element.strokes.some((stroke) => stroke.componentId === componentId)) continue;
      const component = analysis.components.find((item) => item.id === componentId);
      if (!component) continue;
      const traced = traceComponentOutline(
        analysis.rasterLabels,
        analysis.width,
        analysis.height,
        componentId,
        component.bounds,
        options.simplifyTolerance ?? 0.45
      );
      if (traced) {
        traced.elementId = element.id;
        element.strokes.push(traced);
        element.diagnostics.tracedComponentIds.push(componentId);
        covered.add(componentId);
        tracedComponents++;
      } else element.diagnostics.warnings.push("Could not trace a route for component " + componentId + ".");
    }
    const maxId = elements.reduce((max, element) => Math.max(max, element.id), 0);
    const orphanCount = attachOrphanPaths(elements, primary.orphanPaths, maxId + 1, analysis.authorOrder ? analysis.unassignedElementId : void 0);
    const componentOwners = new Set(elements.flatMap((element) => element.componentIds));
    const labelsWithoutElements = analysis.components.filter((component) => !componentOwners.has(component.id)).length;
    const componentRouteSet = new Set(elements.flatMap(
      (element) => element.strokes.map((stroke) => stroke.componentId).filter((id) => Number.isInteger(id))
    ));
    const componentsWithoutStrokes = analysis.components.filter((component) => !componentRouteSet.has(component.id)).length;
    const warnings = analysis.diagnostics.warnings.slice();
    if (orphanCount) warnings.push(orphanCount + (analysis.authorOrder ? " unassigned vector paths were retained in the remainder." : " vector paths were kept as independent elements."));
    if (componentsWithoutStrokes) warnings.push(componentsWithoutStrokes + " raster components still have no pen path.");
    const diagnostics = {
      ...analysis.diagnostics,
      phase: "planning",
      elementCount: elements.length,
      inputCenterlinePaths: centerPaths.length,
      inputContourPaths: contourPaths.length,
      assignedPaths: assigned,
      splitPaths: split,
      tracedComponents,
      orphanPaths: orphanCount,
      labelsWithoutElements,
      componentsWithoutStrokes,
      warnings
    };
    const pixelZones = (options.zones ?? []).map((zone) => ({ x: zone.x * analysis.width, y: zone.y * analysis.height, w: zone.w * analysis.width, h: zone.h * analysis.height }));
    const finalized = finalizeElements(elements, direction, pixelZones, analysis.authorOrder ? analysis.elements.map((element) => element.id) : void 0);
    const plans = finalized.elements.map((plan) => {
      const element = elements.find((item) => item.id === plan.id);
      if (element) plan.diagnostics = element.diagnostics;
      return plan;
    });
    return {
      schemaVersion: 2,
      width: analysis.width,
      height: analysis.height,
      rasterLabels: analysis.rasterLabels,
      components: analysis.components,
      elements: plans,
      lines: finalized.lines,
      length: finalized.length,
      totalDistance: finalized.totalDistance,
      direction,
      diagnostics
    };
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
  function nearestComponentPixel2(labels, width, height, x, y, componentId) {
    const ix = Math.max(0, Math.min(width - 1, Math.round(x))), iy = Math.max(0, Math.min(height - 1, Math.round(y)));
    const direct = iy * width + ix;
    if (labels[direct] === componentId) return direct;
    for (let radius = 1; radius <= 5; radius++) {
      let best = -1, bestDistance = Infinity;
      for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
        const nx = ix + dx, ny = iy + dy;
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const pixel = ny * width + nx;
        if (labels[pixel] !== componentId) continue;
        const squared = dx * dx + dy * dy;
        if (squared < bestDistance) {
          best = pixel;
          bestDistance = squared;
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }
  function collectComponentBounds(labels, width, height) {
    const bounds = /* @__PURE__ */ new Map();
    for (let pixel = 0; pixel < labels.length; pixel++) {
      const id = labels[pixel];
      if (!id) continue;
      const x = pixel % width, y = pixel / width | 0, current = bounds.get(id);
      if (current) {
        current.minX = Math.min(current.minX, x);
        current.minY = Math.min(current.minY, y);
        current.maxX = Math.max(current.maxX, x);
        current.maxY = Math.max(current.maxY, y);
      } else bounds.set(id, { minX: x, minY: y, maxX: x, maxY: y });
    }
    return bounds;
  }
  function scheduleComponent(input, componentId, elementId, windowStart, windowEnd, segments, timings, coverage, bounds, queue, geodesic, originTime, maximumTime) {
    const { width, height, rasterLabels, totalDistance } = input;
    const minX = Math.max(0, bounds.minX - 1), maxX = Math.min(width - 1, bounds.maxX + 1);
    const minY = Math.max(0, bounds.minY - 1), maxY = Math.min(height - 1, bounds.maxY + 1);
    const seeds = /* @__PURE__ */ new Map();
    for (const segment of segments) {
      if (segment.elementId !== elementId || segment.line.componentId !== componentId) continue;
      for (let pointIndex = 0; pointIndex < segment.line.points.length; pointIndex++) {
        const point = segment.line.points[pointIndex];
        const pixel = nearestComponentPixel2(rasterLabels, width, height, point[0], point[1], componentId);
        if (pixel < 0) continue;
        const travelled = segment.draw + segment.cumulative[Math.min(pointIndex, segment.cumulative.length - 1)];
        const time = Math.max(windowStart, Math.min(windowEnd, Math.floor(maximumTime * travelled / totalDistance)));
        const current = seeds.get(pixel);
        if (current === void 0 || time < current) seeds.set(pixel, time);
      }
    }
    if (!seeds.size) throw new Error("Component " + componentId + " has no hand-path seed in element " + elementId + ".");
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const pixel = y * width + x;
      if (rasterLabels[pixel] === componentId) geodesic[pixel] = 4294967295;
    }
    let head = 0, tail = 0;
    for (const [pixel, time] of seeds) {
      if (geodesic[pixel] !== 0) {
        geodesic[pixel] = 0;
        originTime[pixel] = time;
        queue[tail++] = pixel;
      } else originTime[pixel] = Math.min(originTime[pixel], time);
    }
    let maximumDistance = 0;
    const dx = [-1, -1, 0, 1, 1, 1, 0, -1], dy = [0, -1, -1, -1, 0, 1, 1, 1];
    while (head < tail) {
      const pixel = queue[head++], x = pixel % width, y = pixel / width | 0;
      for (let direction = 0; direction < 8; direction++) {
        const nx = x + dx[direction], ny = y + dy[direction];
        if (nx < minX || nx > maxX || ny < minY || ny > maxY) continue;
        const next = ny * width + nx;
        if (rasterLabels[next] !== componentId || geodesic[next] !== 4294967295) continue;
        geodesic[next] = geodesic[pixel] + 1;
        originTime[next] = originTime[pixel];
        maximumDistance = Math.max(maximumDistance, geodesic[next]);
        queue[tail++] = next;
      }
    }
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const pixel = y * width + x;
      if (rasterLabels[pixel] !== componentId) continue;
      const hops = geodesic[pixel];
      if (hops === 4294967295) throw new Error("Unreached pixel in connected component " + componentId + ".");
      const timeSpan = Math.max(0, windowEnd - windowStart);
      const seedProgress = timeSpan ? Math.max(0, Math.min(1, (originTime[pixel] - windowStart) / timeSpan)) : 1;
      const spatialProgress = maximumDistance > 0 ? hops / maximumDistance : 1;
      const proposed = input.revealSpread === "near-pen" ? originTime[pixel] + hops * maximumTime / totalDistance : windowStart + (seedProgress + (1 - seedProgress) * spatialProgress) * timeSpan;
      timings[pixel] = Math.max(windowStart, Math.min(windowEnd, Math.floor(proposed)));
      coverage[pixel] = 1;
    }
  }
  function buildRevealSchedule(input) {
    const { width, height, rasterLabels, lines, shapeGroups } = input;
    const totalPixels = width * height;
    if (rasterLabels.length !== totalPixels) throw new TypeError("Raster ownership map has invalid dimensions.");
    const travel = buildTravelSegments(lines), totalDistance = travel.totalDistance;
    if (!(totalDistance > 0)) throw new Error("Cannot schedule a scene without a physical hand route.");
    const resolution = input.resolution === 65536 ? 65536 : 256, maximumTime = resolution - 1, TimingArray = resolution === 65536 ? Uint16Array : Uint8Array;
    const timings = new TimingArray(totalPixels), coverage = new Uint8Array(totalPixels);
    const elementSegments = /* @__PURE__ */ new Map();
    for (const segment of travel.segments) {
      const list = elementSegments.get(segment.elementId) ?? [];
      list.push(segment);
      elementSegments.set(segment.elementId, list);
    }
    const elementWindows = shapeGroups.map((group) => {
      const segments = elementSegments.get(group.id) ?? [];
      if (!segments.length) throw new Error("Element " + group.id + " has no hand path.");
      return {
        elementId: group.id,
        start: Math.max(0, Math.floor(maximumTime * segments[0].draw / totalDistance)),
        end: Math.min(maximumTime, Math.ceil(maximumTime * segments[segments.length - 1].end / totalDistance))
      };
    });
    const boundsByLabel = collectComponentBounds(rasterLabels, width, height);
    const queue = new Uint32Array(totalPixels), geodesic = new Uint32Array(totalPixels), originTime = new TimingArray(totalPixels);
    const unseededComponents = [];
    for (const group of shapeGroups) {
      const window = elementWindows.find((item) => item.elementId === group.id);
      for (const componentId of group.rasterComponentLabels) {
        const bounds = boundsByLabel.get(componentId);
        if (!bounds) {
          unseededComponents.push(componentId);
          continue;
        }
        try {
          scheduleComponent(
            { ...input, totalDistance },
            componentId,
            group.id,
            window.start,
            window.end,
            elementSegments.get(group.id) ?? [],
            timings,
            coverage,
            bounds,
            queue,
            geodesic,
            originTime,
            maximumTime
          );
        } catch (error) {
          unseededComponents.push(componentId);
        }
      }
    }
    if (unseededComponents.length) throw new Error("Components without hand-seeded reveal routes: " + [...new Set(unseededComponents)].join(", "));
    let backgroundPixels = 0;
    for (let pixel = 0; pixel < totalPixels; pixel++) if (rasterLabels[pixel] === 0) {
      timings[pixel] = 0;
      coverage[pixel] = 1;
      backgroundPixels++;
    }
    let scheduledPixels = 0, unscheduledPixels = 0;
    for (const value of coverage) {
      if (value) scheduledPixels++;
      else unscheduledPixels++;
    }
    if (unscheduledPixels) throw new Error(unscheduledPixels + " source pixels have no reveal timestamp.");
    const ends = new Uint32Array(resolution + 1);
    for (const time of timings) ends[time + 1]++;
    for (let index = 1; index < ends.length; index++) ends[index] += ends[index - 1];
    const cursor = ends.slice(), order = new Uint32Array(totalPixels);
    for (let pixel = 0; pixel < totalPixels; pixel++) order[cursor[timings[pixel]]++] = pixel;
    return {
      order,
      ends,
      timings,
      totalPixels,
      totalDistance,
      elementWindows,
      diagnostics: { scheduledPixels, backgroundPixels, unscheduledPixels, unseededComponents: [] }
    };
  }

  // src/engine-v2/legacy-adapter.ts
  function buildLegacyRevealInput(scene) {
    const width = scene.src?.width ?? 0, height = scene.src?.height ?? 0;
    const labels = scene.rasterLabels;
    const isUint32Labels = !!labels && ArrayBuffer.isView(labels) && Object.prototype.toString.call(labels) === "[object Uint32Array]";
    if (!width || !height || !isUint32Labels) {
      throw new Error("Engine v2: no raster ownership map. Analyse the image before preview or export.");
    }
    return {
      width,
      height,
      rasterLabels: labels,
      lines: scene.lines ?? [],
      totalDistance: scene.totalDistance ?? 0,
      resolution: scene.revealResolution === 65536 ? 65536 : 256,
      revealSpread: "near-pen",
      shapeGroups: (scene.shapeGroups ?? []).map((group) => ({
        id: group.id,
        rasterComponentLabels: group.rasterComponentLabels.slice()
      }))
    };
  }
  function applyToLegacyScene(scene, precomputedAnalysis) {
    const width = scene.src.width, height = scene.src.height;
    let analysis = precomputedAnalysis ?? scene.engineAnalysisV2;
    if (analysis && (analysis.width !== width || analysis.height !== height || analysis.rasterLabels.length !== width * height)) analysis = void 0;
    if (!analysis) {
      const context = scene.src.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Engine v2 cannot read the image canvas.");
      analysis = analyzeRaster(context.getImageData(0, 0, width, height).data, width, height);
    }
    const options = {
      direction: scene.elementDirection ?? "rtl",
      motionStyle: scene.motionStyle ?? "smart",
      zones: scene.zones ?? []
    };
    const plan = buildDrawingPlan(analysis, scene.centerBaseLines ?? [], scene.baseLines ?? [], options);
    scene.engineAnalysisV2 = analysis;
    scene.enginePlanV2 = plan;
    scene.engineDiagnostics = plan.diagnostics;
    scene.engineScheduleError = void 0;
    scene.rasterLabels = plan.rasterLabels;
    scene.lines = plan.lines;
    scene.length = plan.length;
    scene.totalDistance = plan.totalDistance;
    scene.shapeGroups = plan.elements.map((element) => ({
      id: element.id,
      rasterComponentLabels: element.componentIds.slice(),
      pathCount: element.strokes.length,
      bounds: { ...element.bounds },
      startDistance: element.startDistance,
      endDistance: element.endDistance
    }));
    scene.usingCenterline = options.motionStyle !== "contour" && plan.lines.some((line) => line.source === "centerline");
    return { analysis, plan };
  }
  function buildLegacyRevealSchedule(scene) {
    return buildRevealSchedule(buildLegacyRevealInput(scene));
  }

  // src/engine-v2/diagnostics.ts
  function createEngineReport(analysis, plan, schedule) {
    return {
      reportVersion: 1,
      engineVersion: "2.0.0",
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      analysis: { ...analysis.diagnostics, warnings: analysis.diagnostics.warnings.slice(), durationsMs: { ...analysis.diagnostics.durationsMs } },
      plan: { ...plan.diagnostics, warnings: plan.diagnostics.warnings.slice(), durationsMs: { ...plan.diagnostics.durationsMs } },
      ...schedule ? { schedule: { ...schedule.diagnostics } } : {},
      elements: plan.elements.map((element) => ({
        id: element.id,
        orderIndex: element.orderIndex,
        componentIds: element.componentIds.slice(),
        bounds: { ...element.bounds },
        strokeCount: element.strokes.length,
        strokeSources: element.strokes.map((stroke) => stroke.source ?? "orphan"),
        tracedComponentIds: element.diagnostics.tracedComponentIds.slice(),
        warnings: element.diagnostics.warnings.slice(),
        startDistance: element.startDistance,
        endDistance: element.endDistance
      }))
    };
  }

  // src/engine-v2/pipeline.ts
  function analyzeAndPlan(frame, centerPaths, contourPaths, options = {}) {
    const analysis = analyzeRaster(frame.pixels, frame.width, frame.height);
    const plan = buildDrawingPlan(analysis, centerPaths, contourPaths, options);
    const reveal = buildRevealSchedule({
      width: plan.width,
      height: plan.height,
      rasterLabels: plan.rasterLabels,
      lines: plan.lines,
      totalDistance: plan.totalDistance,
      shapeGroups: plan.elements.map((element) => ({ id: element.id, rasterComponentLabels: element.componentIds }))
    });
    return { analysis, plan, reveal };
  }

  // src/engine-v2/worker-contract.ts
  function createRevealWorkerRequest(id, scene) {
    if (!Number.isInteger(id) || id < 1) throw new TypeError("Worker request ID must be a positive integer.");
    if (scene.rasterLabels.length !== scene.width * scene.height) throw new TypeError("Worker payload raster dimensions do not match.");
    if (!scene.shapeGroups.length) throw new TypeError("Worker payload must contain at least one drawable element.");
    return {
      id,
      width: scene.width,
      height: scene.height,
      totalDistance: scene.totalDistance,
      rasterLabels: scene.rasterLabels.slice(),
      lines: scene.lines.map((line) => ({
        ...line,
        points: line.points.map((point) => [point[0], point[1]])
      })),
      shapeGroups: scene.shapeGroups.map((group) => ({
        id: group.id,
        rasterComponentLabels: group.rasterComponentLabels.slice()
      }))
    };
  }
  function workerTransferables(request) {
    return [request.rasterLabels.buffer];
  }

  // src/engine-v2/index.ts
  var ENGINE_VERSION = "2.0.0";
  return __toCommonJS(index_exports);
})();
//# sourceMappingURL=engine-v2.js.map
