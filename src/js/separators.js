class SeparatorEditor {
  constructor(collage) {
    this.collage = collage;
    this.canvas = collage.canvasElement;
    this.layer = document.getElementById('separator-controls');
    this.guide = document.getElementById('separator-guide');
    this.lines = this.layer.querySelector('svg');
    this.center = this.layer.querySelector('.separator-center');
    this.hubs = [];
    this.selected = null;
    this.drag = null;
    this.bindHandle(this.center);
    this.canvas.addEventListener('pointerleave', () => this.scheduleHide());
    window.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !this.drag) return;
      event.preventDefault();
      event.stopPropagation();
      this.finishDrag(true);
    }, true);
    window.addEventListener('blur', () => {
      if (this.drag) this.finishDrag(true);
      this.hide();
    });
    observeViewportChanges(() => {
      if (this.drag) this.finishDrag(true);
      if (this.selected) this.position();
    });
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        if (this.drag) this.finishDrag(true);
        if (this.selected) this.position();
      });
      this.resizeObserver.observe(this.canvas);
    }
  }

  bindHandle(handle) {
    handle.addEventListener('pointerenter', () => clearTimeout(this.hideTimer));
    handle.addEventListener('pointerdown', event => this.pointerDown(event));
    handle.addEventListener('pointermove', event => this.pointerMove(event));
    handle.addEventListener('pointerup', event => this.pointerUp(event));
    handle.addEventListener('pointercancel', event => this.pointerUp(event, true));
    handle.addEventListener('lostpointercapture', event => this.pointerUp(event, true));
    handle.addEventListener('keydown', event => this.handleKeydown(event));
    handle.addEventListener('click', event => event.stopPropagation());
  }

  getState() {
    const layout = this.collage.layout;
    if (!layout || layout.cells.length < 2 || this.collage.transformActive || this.collage.resizeActive) return null;
    if (this.state?.source === layout) return this.state;
    if (layout.id !== 'mesh' && !makeEditableLayout(layout, this.canvas.width, this.canvas.height)) {
      console.warn('Separator editing is unavailable because this layout does not tile the canvas.');
      this.state = { source: layout, edges: [] };
      return this.state;
    }
    const mesh = separatorMeshFromLayout(layout, this.canvas.width, this.canvas.height);
    const graph = separatorGraph(mesh.faces);
    const edges = separatorSelectableEdges(mesh.faces, graph);
    this.state = { source: layout, mesh, graph, edges };
    return this.state;
  }

  nearest(event) {
    const state = this.getState();
    if (!state) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    let nearest = null;
    let best = 14;
    for (const edge of state.edges) {
      const ax = edge.a.x * rect.width;
      const ay = edge.a.y * rect.height;
      const dx = (edge.b.x - edge.a.x) * rect.width;
      const dy = (edge.b.y - edge.a.y) * rect.height;
      const length = dx * dx + dy * dy;
      if (!length) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length));
      const distance = Math.hypot(x - ax - t * dx, y - ay - t * dy);
      if (distance < best) {
        best = distance;
        nearest = edge;
      }
    }
    return nearest;
  }

  isNearSeparator(event) {
    return Boolean(this.nearest(event));
  }

  hover(event) {
    if (this.drag) return true;
    const edge = this.nearest(event);
    if (!edge) {
      this.scheduleHide();
      return false;
    }
    this.show(edge);
    return true;
  }

  selectAt(event) {
    const edge = this.nearest(event);
    if (!edge) {
      this.hide();
      return false;
    }
    this.collage.hideFloatingMenu();
    this.show(edge);
    return true;
  }

  show(edge) {
    clearTimeout(this.hideTimer);
    this.selected = edge;
    this.center.hidden = !this.canMoveCenter(edge);
    while (this.hubs.length < edge.hubs.length) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'separator-handle separator-hub';
      this.bindHandle(button);
      this.layer.appendChild(button);
      this.hubs.push(button);
    }
    while (this.hubs.length > edge.hubs.length) this.hubs.pop().remove();
    this.hubs.forEach((button, index) => {
      const point = edge.hubs[index];
      const boundary = this.boundaryAxes(point);
      button.dataset.hub = index;
      button.setAttribute('aria-label', boundary.x || boundary.y ? 'Move canvas-edge junction' : 'Move separator junction');
      button.title = boundary.x || boundary.y
        ? 'Drag along the canvas edge; use arrow keys for precision'
        : 'Drag the junction; use arrow keys for precision';
    });
    this.layer.hidden = false;
    this.position();
  }

  focusFirstHandle() {
    (this.center.hidden ? this.hubs[0] || this.canvas : this.center).focus();
  }

  canMoveCenter(edge) {
    const state = this.getState();
    const rect = this.canvas.getBoundingClientRect();
    if (!state || !rect.width || !rect.height) return false;
    state.centerMoves ??= new Map();
    const key = `${edge.index}:${rect.width}:${rect.height}`;
    if (state.centerMoves.has(key)) return state.centerMoves.get(key);
    const vertical = Math.abs((edge.b.y - edge.a.y) * rect.height) >=
      Math.abs((edge.b.x - edge.a.x) * rect.width);
    const step = 0.1 / (vertical ? rect.width : rect.height);
    const movable = [-step, step].some(value => separatorMoveConstrained(
      state.mesh.faces, edge, vertical ? { x: value, y: 0 } : { x: 0, y: value },
    ));
    state.centerMoves.set(key, movable);
    return movable;
  }

  scheduleHide() {
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => {
      if (!this.drag && !this.layer.contains(document.activeElement)) this.hide();
    }, 350);
  }

  hide() {
    clearTimeout(this.hideTimer);
    if (this.drag) this.finishDrag(true);
    this.selected = null;
    delete this.layer.dataset.limited;
    this.layer.hidden = true;
    this.guide.hidden = true;
  }

  boundaryAxes(point) {
    return {
      x: Math.abs(point.x) <= SEPARATOR_EPSILON || Math.abs(point.x - 1) <= SEPARATOR_EPSILON,
      y: Math.abs(point.y) <= SEPARATOR_EPSILON || Math.abs(point.y - 1) <= SEPARATOR_EPSILON,
    };
  }

  position() {
    if (!this.selected) return;
    const rect = this.canvas.getBoundingClientRect();
    const parent = this.layer.parentElement.getBoundingClientRect();
    const { a, b, hubs } = this.selected;
    const screen = point => ({
      x: rect.left - parent.left + point.x * rect.width,
      y: rect.top - parent.top + point.y * rect.height,
    });
    const start = screen(a);
    const end = screen(b);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy) || 1;
    this.layer.dataset.orientation = Math.abs(dy) >= Math.abs(dx) ? 'vertical' : 'horizontal';
    const actualHubs = hubs.map(screen);
    const projections = actualHubs.map(point => ((point.x - start.x) * dx + (point.y - start.y) * dy) / length);
    const separated = projections.slice();
    for (let i = 1; i < separated.length; i++) separated[i] = Math.max(separated[i], separated[i - 1] + 42);
    const offset = separated.length ? (separated[separated.length - 1] - projections[projections.length - 1]) / 2 : 0;
    const displayHubs = actualHubs.map((point, index) => ({
      x: point.x + (separated[index] - projections[index] - offset) * dx / length,
      y: point.y + (separated[index] - projections[index] - offset) * dy / length,
    }));
    const midpoint = screen(separatorPointAt({ a, b }, 0.5));
    const center = { ...midpoint };
    if (displayHubs.some(point => Math.hypot(point.x - center.x, point.y - center.y) < 38)) {
      center.x -= 36 * dy / length;
      center.y += 36 * dx / length;
    }
    const handles = [this.center, ...this.hubs];
    const actual = [midpoint, ...actualHubs];
    const display = [center, ...displayHubs];
    while (this.lines.children.length < handles.length) {
      this.lines.appendChild(document.createElementNS('http://www.w3.org/2000/svg', 'line'));
    }
    while (this.lines.children.length > handles.length) this.lines.lastElementChild.remove();
    handles.forEach((handle, index) => {
      handle.style.left = `${display[index].x}px`;
      handle.style.top = `${display[index].y}px`;
      const line = this.lines.children[index];
      line.style.display = handle.hidden ? 'none' : '';
      line.setAttribute('x1', actual[index].x);
      line.setAttribute('y1', actual[index].y);
      line.setAttribute('x2', display[index].x);
      line.setAttribute('y2', display[index].y);
    });
  }

  startDrag(handle, rect) {
    const state = this.getState();
    if (!state || !this.selected || handle.hidden) return false;
    const hubIndex = handle === this.center ? null : Number(handle.dataset.hub);
    this.drag = {
      handle, hubIndex, hub: hubIndex === null ? null : this.selected.hubs[hubIndex],
      originalLayout: this.collage.layout, mesh: state.mesh, vertices: state.graph.vertices,
      edge: this.selected, rect,
    };
    this.layer.dataset.dragging = 'true';
    handle.classList.add('is-active');
    return true;
  }

  pointerDown(event) {
    if (!this.selected || this.drag || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (!this.startDrag(event.currentTarget, this.canvas.getBoundingClientRect())) return;
    event.preventDefault();
    event.stopPropagation();
    this.collage.hideFloatingMenu();
    this.drag.pointerId = event.pointerId;
    this.drag.startX = event.clientX;
    this.drag.startY = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  pointerMove(event) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    event.preventDefault();
    this.drag.next = { x: event.clientX - this.drag.startX, y: event.clientY - this.drag.startY };
    if (!this.frameRequest) {
      this.frameRequest = requestAnimationFrame(() => {
        this.frameRequest = null;
        if (this.drag?.next) this.applyDrag(this.drag.next.x, this.drag.next.y);
      });
    }
  }

  pointerUp(event, cancelled = false) {
    if (!this.drag || event.pointerId !== this.drag.pointerId) return;
    if (this.frameRequest) cancelAnimationFrame(this.frameRequest);
    this.frameRequest = null;
    if (!cancelled) this.applyDrag(event.clientX - this.drag.startX, event.clientY - this.drag.startY);
    this.finishDrag(cancelled);
  }

  applyDrag(dx, dy, snapping = true) {
    const drag = this.drag;
    const { edge, rect, hub } = drag;
    const vertical = Math.abs((edge.b.y - edge.a.y) * rect.height) >= Math.abs((edge.b.x - edge.a.x) * rect.width);
    const boundary = hub ? this.boundaryAxes(hub) : { x: !vertical, y: vertical };
    let movement = { x: boundary.x ? 0 : dx / rect.width, y: boundary.y ? 0 : dy / rect.height };
    const unsnapped = { ...movement };
    const anchor = hub || separatorPointAt(edge, 0.5);
    let guide = null;
    if (snapping) {
      for (const axis of ['x', 'y']) {
        if (boundary[axis] || Math.abs(movement[axis]) <= SEPARATOR_EPSILON) continue;
        const size = axis === 'x' ? rect.width : rect.height;
        const proposed = anchor[axis] + movement[axis];
        let closest = 6;
        let snapped = null;
        const gridValue = Math.round(proposed * COLLAGE_GRID_DIVISIONS) / COLLAGE_GRID_DIVISIONS;
        const targets = hub && gridValue >= 0 && gridValue <= 1 && Math.abs(gridValue - proposed) * size <= closest
          ? [gridValue]
          : [0.5, ...drag.vertices.map(point => point[axis])];
        for (const value of targets) {
          const distance = Math.abs(value - proposed) * size;
          if (distance <= closest) {
            closest = distance;
            snapped = value;
          }
        }
        if (snapped !== null) {
          movement[axis] = snapped - anchor[axis];
          guide = { axis, value: snapped };
        }
      }
    }
    const candidate = factor => {
      const delta = { x: movement.x * factor, y: movement.y * factor };
      return hub ? separatorMoveHub(drag.mesh.faces, hub, delta, edge) :
        separatorMoveConstrained(drag.mesh.faces, edge, delta);
    };
    let faces = Math.hypot(movement.x, movement.y) > SEPARATOR_EPSILON ? candidate(1) : null;
    if (!faces && (movement.x !== unsnapped.x || movement.y !== unsnapped.y)) {
      movement = unsnapped;
      faces = Math.hypot(movement.x, movement.y) > SEPARATOR_EPSILON ? candidate(1) : null;
      guide = null;
    }
    let limited = false;
    if (!faces && Math.hypot(movement.x, movement.y) > SEPARATOR_EPSILON) {
      limited = true;
      const desired = { ...movement };
      const clamp = (target, knownInvalid = false) => {
        movement = target;
        let valid = 0;
        let invalid = 1;
        let result = knownInvalid ? null : candidate(1);
        if (result) valid = 1;
        else {
          for (let i = 0; i < 12; i++) {
            const middle = (valid + invalid) / 2;
            const next = candidate(middle);
            if (next) {
              valid = middle;
              result = next;
            } else {
              invalid = middle;
            }
          }
        }
        return {
          faces: result,
          movement: { x: target.x * valid, y: target.y * valid },
        };
      };
      let projected = null;
      let best = null;
      if (snapping && hub && !boundary.x && !boundary.y) {
        if (!('hubRegion' in drag)) {
          drag.hubRegion = separatorHubMovementRegion(drag.mesh.faces, hub, edge, rect.width, rect.height);
        }
        projected = separatorProjectMovement(drag.hubRegion, {
          x: desired.x * rect.width, y: desired.y * rect.height,
        });
        if (projected) {
          movement = { x: projected.x / rect.width, y: projected.y / rect.height };
          const next = candidate(1);
          if (next) best = { faces: next, movement };
        }
      }
      if (!best) {
        best = clamp(desired, true);
        if (projected) {
          const alternative = clamp({ x: projected.x / rect.width, y: projected.y / rect.height }, true);
          const distance = result => Math.hypot(
            (result.movement.x - desired.x) * rect.width,
            (result.movement.y - desired.y) * rect.height,
          );
          if (alternative.faces && distance(alternative) < distance(best)) best = alternative;
        }
      }
      movement = best.movement;
      faces = best.faces;
    }
    if (!faces || Math.hypot(movement.x * rect.width, movement.y * rect.height) < 0.1) {
      if (this.collage.layout !== drag.originalLayout) {
        this.collage.layout = drag.originalLayout;
        this.state = null;
        this.selected = edge;
        this.position();
        this.collage.render();
      }
      this.layer.dataset.limited = String(limited);
      this.guide.hidden = true;
      return;
    }
    this.layer.dataset.limited = String(limited);
    this.collage.layout = separatorMeshLayout(faces, this.canvas.width, this.canvas.height);
    this.state = null;
    const same = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) <= SEPARATOR_EPSILON;
    const move = point => ({ x: point.x + movement.x, y: point.y + movement.y });
    const start = !hub || same(edge.a, hub) ? move(edge.a) : edge.a;
    const end = !hub || same(edge.b, hub) ? move(edge.b) : edge.b;
    const followsBoundary = hub && edge.indices.length > 1 && (same(edge.a, hub) || same(edge.b, hub));
    this.selected = {
      ...edge,
      a: start,
      b: end,
      hubs: edge.hubs.map(point => followsBoundary
        ? separatorPointAt({ a: start, b: end }, separatorParameter(edge, point))
        : !hub || same(point, hub) ? move(point) : point),
    };
    this.position();
    this.collage.render();
    this.guide.hidden = !guide || limited;
    if (guide && !limited) {
      const parent = this.guide.parentElement.getBoundingClientRect();
      const x = guide.axis === 'x';
      this.guide.dataset.axis = guide.axis;
      this.guide.style.left = `${rect.left - parent.left + (x ? guide.value * rect.width : 0)}px`;
      this.guide.style.top = `${rect.top - parent.top + (x ? 0 : guide.value * rect.height)}px`;
      this.guide.style.width = `${x ? 0 : rect.width}px`;
      this.guide.style.height = `${x ? rect.height : 0}px`;
    }
  }

  finishDrag(cancelled, keyboard = false) {
    if (!this.drag) return;
    if (this.frameRequest) cancelAnimationFrame(this.frameRequest);
    this.frameRequest = null;
    const drag = this.drag;
    const preview = this.selected;
    this.drag = null;
    drag.handle.classList.remove('is-active');
    delete this.layer.dataset.dragging;
    if (drag.handle.hasPointerCapture?.(drag.pointerId)) drag.handle.releasePointerCapture(drag.pointerId);
    if (cancelled) {
      this.collage.layout = drag.originalLayout;
      this.state = null;
      this.collage.render();
    } else {
      this.collage.onChange?.();
    }
    const rect = this.canvas.getBoundingClientRect();
    const target = cancelled ? drag.edge : preview;
    const midpoint = separatorPointAt(target, 0.5);
    const state = this.getState();
    const closest = state?.edges.reduce((best, edge) => {
      const center = separatorPointAt(edge, 0.5);
      const distance = Math.hypot((center.x - midpoint.x) * rect.width, (center.y - midpoint.y) * rect.height);
      return !best || distance < best.distance ? { edge, distance } : best;
    }, null);
    this.guide.hidden = true;
    delete this.layer.dataset.limited;
    if (closest) {
      this.show(closest.edge);
      if (keyboard) {
        if (drag.hubIndex === null) this.focusFirstHandle();
        else {
          const point = cancelled ? drag.hub : preview.hubs[drag.hubIndex];
          const index = closest.edge.hubs.reduce((best, hub, i) =>
            Math.hypot(hub.x - point.x, hub.y - point.y) <
            Math.hypot(closest.edge.hubs[best].x - point.x, closest.edge.hubs[best].y - point.y) ? i : best, 0);
          if (this.hubs[index]) this.hubs[index].focus();
          else this.focusFirstHandle();
        }
      }
    } else {
      this.hide();
      if (keyboard) this.canvas.focus();
    }
  }

  handleKeydown(event) {
    if (!this.selected || this.drag) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.hide();
      this.canvas.focus();
      return;
    }
    const step = event.shiftKey ? 10 : 1;
    let dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
    let dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
    if (!dx && !dy) return;
    const rect = this.canvas.getBoundingClientRect();
    const hub = event.currentTarget === this.center ? null : this.selected.hubs[Number(event.currentTarget.dataset.hub)];
    if (hub) {
      const boundary = this.boundaryAxes(hub);
      if (boundary.x) dx = 0;
      if (boundary.y) dy = 0;
    } else {
      const vertical = Math.abs((this.selected.b.y - this.selected.a.y) * rect.height) >=
        Math.abs((this.selected.b.x - this.selected.a.x) * rect.width);
      if (vertical) dy = 0;
      else dx = 0;
    }
    if (!dx && !dy) return;
    event.preventDefault();
    event.stopPropagation();
    if (!this.startDrag(event.currentTarget, rect)) return;
    this.applyDrag(dx, dy, false);
    this.finishDrag(false, true);
  }
}
