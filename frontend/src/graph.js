const COLORS = [
  "#f4b36c",
  "#78d7be",
  "#b7a5ff",
  "#8ab8f9",
  "#f8a3bc",
  "#c5db7f",
];
export class GraphView {
  constructor(
    host,
    {
      nodes = [],
      edges = [],
      layout = "network",
      onSelect = () => {},
      label = (id) => id,
      groups = [],
      widthLabel = "",
    } = {},
  ) {
    this.host = host;
    this.nodes = nodes;
    this.edges = edges;
    this.layout = layout;
    this.onSelect = onSelect;
    this.label = label;
    this.groups = groups;
    this.widthLabel = widthLabel;
    this.highlight = new Set();
    this.removed = new Set();
    this.selected = null;
    this.visibleEdges = null;
    this.degree = null;
    this.scale = 1;
    this.tx = 0;
    this.ty = 0;
    host.innerHTML =
      '<canvas aria-label="Interaktivni graf"></canvas><div class="graph-overlay"></div><div class="graph-controls"><button data-g="minus">−</button><button data-g="plus">+</button><button data-g="reset">Prilagodi</button></div>';
    this.canvas = host.querySelector("canvas");
    this.ctx = this.canvas.getContext("2d");
    host.querySelector(".graph-overlay").textContent =
      nodes.length +
      " čvorova · " +
      edges.length +
      " grana" +
      (widthLabel ? " · " + widthLabel : "");
    this.groupMap = new Map();
    groups.forEach((g, i) =>
      g.members.forEach((v) => this.groupMap.set(v, COLORS[i % COLORS.length])),
    );
    this.positions = new Map();
    this.setupPositions();
    this.obs = new ResizeObserver(() => this.resize());
    this.obs.observe(host);
    this.resize();
    host.querySelector('[data-g="minus"]').onclick = () => {
      this.scale = Math.max(0.3, this.scale / 1.2);
      this.draw();
    };
    host.querySelector('[data-g="plus"]').onclick = () => {
      this.scale = Math.min(3, this.scale * 1.2);
      this.draw();
    };
    host.querySelector('[data-g="reset"]').onclick = () => {
      this.scale = 1;
      this.tx = 0;
      this.ty = 0;
      this.draw();
    };
    this.canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.scale = Math.max(
          0.25,
          Math.min(4, this.scale * (e.deltaY < 0 ? 1.1 : 0.91)),
        );
        this.draw();
      },
      { passive: false },
    );
    this.canvas.addEventListener("pointerdown", (e) => {
      const p = this.coords(e),
        hit = this.hit(p);
      this.drag = { x: e.offsetX, y: e.offsetY, hit, move: false };
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener("pointermove", (e) => {
      if (!this.drag) return;
      const d = this.drag,
        dx = e.offsetX - d.x,
        dy = e.offsetY - d.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) d.move = true;
      if (d.hit) {
        const p = this.positions.get(d.hit.id);
        p.x += dx / this.fx / this.scale;
        p.y += dy / this.fy / this.scale;
      } else {
        this.tx += dx;
        this.ty += dy;
      }
      d.x = e.offsetX;
      d.y = e.offsetY;
      this.draw();
    });
    this.canvas.addEventListener("pointerup", (e) => {
      if (!this.drag) return;
      if (!this.drag.move) {
        const p = this.coords(e),
          n = this.hit(p);
        if (n) {
          this.selected = n.id;
          this.onSelect("node", n);
          this.draw();
        } else {
          const edge = this.hitEdge(p);
          if (edge) this.onSelect("edge", edge);
          else {
            this.selected = null;
            this.draw();
          }
        }
      }
      this.drag = null;
    });
  }
  setupPositions() {
    if (this.layout === "bipartite") {
      const a = this.nodes.filter((n) => n.type === "ip"),
        b = this.nodes.filter((n) => n.type !== "ip");
      [a, b].forEach((ns, i) =>
        ns.forEach((n, j) =>
          this.positions.set(n.id, {
            x: i ? 670 : 230,
            y: 55 + ((j + 1) * 440) / (ns.length + 1),
          }),
        ),
      );
      return;
    }
    const connected = new Set(this.edges.flatMap((e) => [e.source, e.target])),
      active = this.nodes.filter((n) => connected.has(n.id)),
      isolated = this.nodes.filter((n) => !connected.has(n.id));
    const ring = active.length ? active : isolated;
    ring.forEach((n, i) => {
      const phi = (2 * Math.PI * i) / ring.length - Math.PI / 2;
      this.positions.set(n.id, {
        x: 450 + Math.cos(phi) * Math.min(290, 65 + ring.length * 15),
        y: 245 + Math.sin(phi) * Math.min(175, 50 + ring.length * 9),
      });
    });
    if (active.length)
      isolated.forEach((n, i) => {
        const cols = Math.min(12, isolated.length),
          row = Math.floor(i / cols),
          col = i % cols;
        this.positions.set(n.id, {
          x: 100 + ((col + 1) * 700) / (cols + 1),
          y:
            449 +
            row *
              Math.min(
                55,
                85 / Math.max(1, Math.ceil(isolated.length / cols) - 1),
              ),
        });
      });
    if (active.length > 1 && active.length <= 70) {
      for (let iter = 0; iter < 150; iter++) {
        const ds = new Map(active.map((n) => [n.id, { x: 0, y: 0 }]));
        for (let i = 0; i < active.length; i++)
          for (let j = i + 1; j < active.length; j++) {
            const a = active[i].id,
              b = active[j].id,
              p = this.positions.get(a),
              q = this.positions.get(b);
            let dx = p.x - q.x,
              dy = p.y - q.y,
              d = Math.max(15, Math.hypot(dx, dy));
            if (d < 16) {
              dx += 1;
              dy += 1;
            }
            const f = 5000 / (d * d);
            ds.get(a).x += (dx / d) * f;
            ds.get(a).y += (dy / d) * f;
            ds.get(b).x -= (dx / d) * f;
            ds.get(b).y -= (dy / d) * f;
          }
        for (const e of this.edges) {
          const p = this.positions.get(e.source),
            q = this.positions.get(e.target),
            a = ds.get(e.source),
            b = ds.get(e.target);
          if (!a || !b) continue;
          const dx = q.x - p.x,
            dy = q.y - p.y,
            d = Math.max(1, Math.hypot(dx, dy)),
            f = (d - 105) * 0.018;
          a.x += (dx / d) * f;
          a.y += (dy / d) * f;
          b.x -= (dx / d) * f;
          b.y -= (dy / d) * f;
        }
        for (const n of active) {
          const p = this.positions.get(n.id),
            d = ds.get(n.id);
          p.x = Math.max(75, Math.min(825, p.x + d.x + (450 - p.x) * 0.002));
          p.y = Math.max(65, Math.min(405, p.y + d.y + (240 - p.y) * 0.002));
        }
      }
      const ps = active.map((n) => this.positions.get(n.id)),
        xs = ps.map((p) => p.x),
        ys = ps.map((p) => p.y);
      const left = Math.min(...xs),
        right = Math.max(...xs),
        top = Math.min(...ys),
        bottom = Math.max(...ys);
      const factor = Math.min(
        2.0,
        620 / Math.max(1, right - left),
        310 / Math.max(1, bottom - top),
      );
      for (const p of ps) {
        p.x = 450 + (p.x - (left + right) / 2) * factor;
        p.y = 235 + (p.y - (top + bottom) / 2) * factor;
      }
    }
  }
  resize() {
    const w = this.host.clientWidth,
      h = this.host.clientHeight,
      ratio = window.devicePixelRatio || 1;
    if (!w || !h) return;
    this.canvas.width = w * ratio;
    this.canvas.height = h * ratio;
    this.w = w;
    this.h = h;
    this.ratio = ratio;
    this.fx = w / 900;
    this.fy = h / 550;
    this.draw();
  }
  coords(e) {
    return {
      x:
        (e.offsetX - this.tx - (this.w / 2) * (1 - this.scale)) /
        (this.fx * this.scale),
      y:
        (e.offsetY - this.ty - (this.h / 2) * (1 - this.scale)) /
        (this.fy * this.scale),
    };
  }
  hit(p) {
    let best = null,
      d = 25;
    for (const n of this.nodes) {
      const q = this.positions.get(n.id),
        a = Math.hypot(p.x - q.x, p.y - q.y);
      if (a < d) {
        d = a;
        best = n;
      }
    }
    return best;
  }
  hitEdge(p) {
    let best = null,
      d = 13;
    for (const e of this.edges) {
      const a = this.positions.get(e.source),
        b = this.positions.get(e.target);
      if (!a || !b) continue;
      const dx = b.x - a.x,
        dy = b.y - a.y,
        t = Math.max(
          0,
          Math.min(
            1,
            ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1),
          ),
        ),
        z = Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
      if (z < d) {
        d = z;
        best = e;
      }
    }
    return best;
  }
  setState({
    active = [],
    removed = [],
    visibleEdges = null,
    degree = null,
  } = {}) {
    this.highlight = new Set(active);
    this.removed = new Set(removed);
    this.visibleEdges = visibleEdges;
    this.degree = degree;
    this.host.querySelector(".graph-overlay").textContent =
      this.nodes.length +
      " čvorova · " +
      (visibleEdges
        ? visibleEdges.size + "/" + this.edges.length
        : this.edges.length) +
      " grana" +
      (this.widthLabel ? " · " + this.widthLabel : "");
    this.draw();
  }
  draw() {
    if (!this.w || !this.h) return;
    const c = this.ctx;
    c.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    c.translate(
      this.tx + (this.w / 2) * (1 - this.scale),
      this.ty + (this.h / 2) * (1 - this.scale),
    );
    c.scale(this.fx * this.scale, this.fy * this.scale);
    c.textAlign = "center";
    c.textBaseline = "middle";
    const fontUnit = 1 / Math.max(0.25, Math.min(this.fx, this.fy));
    if (!this.nodes.length) {
      c.fillStyle = "#8ea4ba";
      c.font = "15px Segoe UI";
      c.fillText("Nema relevantnih čvorova u ovom prozoru.", 450, 270);
      return;
    }
    if (this.layout === "bipartite") {
      c.fillStyle = "#91b6ef";
      c.font = "600 13px Segoe UI";
      c.fillText("IZVORNE IP ADRESE", 230, 34);
      c.fillStyle = "#72d9cb";
      c.fillText("KORISNIČKI RAČUNI", 670, 34);
    }
    for (const e of this.edges) {
      const a = this.positions.get(e.source),
        b = this.positions.get(e.target);
      if (!a || !b) continue;
      const key = JSON.stringify(
        e.source < e.target ? [e.source, e.target] : [e.target, e.source],
      );
      if (this.visibleEdges && !this.visibleEdges.has(key)) continue;
      const active =
        (this.highlight.has(e.source) && this.highlight.has(e.target)) ||
        this.selected === e.source ||
        this.selected === e.target;
      const removed = this.removed.has(e.source) || this.removed.has(e.target);
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.strokeStyle = removed
        ? "#36435166"
        : active
          ? "#f8cc7f"
          : this.groupMap.get(e.source) &&
              this.groupMap.get(e.source) === this.groupMap.get(e.target)
            ? this.groupMap.get(e.source) + "ba"
            : "#6687aab0";
      c.lineWidth = active ? 3 : 1.5 + 1.5 * (e.similarity ?? 0);
      c.stroke();
      if (e.similarity !== undefined && this.nodes.length <= 15 && !removed) {
        const mx = (a.x + b.x) / 2,
          my = (a.y + b.y) / 2;
        c.font = 10 * fontUnit + "px Consolas";
        const txt = e.similarity.toFixed(2),
          w = c.measureText(txt).width + 8;
        c.fillStyle = "#0d1621";
        c.fillRect(mx - w / 2, my - 7 * fontUnit, w, 14 * fontUnit);
        c.fillStyle = active ? "#fbe1a7" : "#afc7e0";
        c.fillText(txt, mx, my);
      }
    }
    for (const n of this.nodes) {
      const p = this.positions.get(n.id),
        active = this.highlight.has(n.id) || this.selected === n.id,
        removed = this.removed.has(n.id);
      const radius = this.nodes.length > 32 ? 9 : 17,
        color = removed
          ? "#48525f"
          : active
            ? "#f5d478"
            : this.groupMap.get(n.id) ||
              (n.type === "user" ? "#55d2c2" : "#78acfa");
      c.beginPath();
      c.arc(p.x, p.y, radius + 5, 0, Math.PI * 2);
      c.fillStyle = color + "20";
      c.fill();
      c.beginPath();
      c.arc(p.x, p.y, radius, 0, Math.PI * 2);
      c.fillStyle = "#152331";
      c.fill();
      c.lineWidth = active ? 3.2 : 2;
      c.strokeStyle = color;
      c.stroke();
      if (this.degree && this.degree[n.id] !== undefined) {
        c.font = "bold " + 10 * fontUnit + "px Consolas";
        c.fillStyle = color;
        c.fillText(String(this.degree[n.id]), p.x, p.y);
      } else {
        c.beginPath();
        c.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
        c.fillStyle = color;
        c.fill();
      }
      if (this.nodes.length <= 45 || active) {
        c.fillStyle = removed ? "#84929f" : "#dee9f5";
        c.font = (active ? "bold " : "") + 11 * fontUnit + "px Consolas";
        c.fillText(
          this.label(n.label ?? n.id),
          p.x,
          p.y + radius + 9 * fontUnit,
        );
      }
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
  }
  dispose() {
    this.obs?.disconnect();
  }
}
