const byId = id => document.getElementById(id);
const viewport = byId("viewport");
const imagery = [...document.querySelectorAll(".imagery")];
const dateButtons = [...document.querySelectorAll(".date")];
const modeButtons = [...document.querySelectorAll(".modes button")];
const w = imageryData.width;
const h = imageryData.height;
const zoomLimit = 12;
const formatNumber = new Intl.NumberFormat("ko-KR");
const dateLabel = date => [date.slice(0, 4), date.slice(4, 6), date.slice(6)].join("-");

const selected = ["20251222"];
let activePair = null;
let mode = "result";
let zoom = 1;
let centerX = w / 2;
let centerY = h / 2;
let drag = null;

function setImage(id, uri) {
  const img = byId(id);
  if (img.getAttribute("src") !== uri) img.setAttribute("src", uri);
}

function renderDates() {
  const sorted = [...selected].sort();
  const [first, second] = sorted;
  activePair = second ? imageryData.comparisons[sorted.join("_")] : null;
  const last = second || first;
  const comparable = Boolean(activePair);

  for (const button of dateButtons) {
    const index = sorted.indexOf(button.dataset.date);
    button.setAttribute("aria-pressed", String(index !== -1));
    if (comparable && index !== -1) {
      button.dataset.order = index === 0 ? "이전" : "이후";
    } else {
      delete button.dataset.order;
    }
  }

  byId("period").textContent = sorted.map(dateLabel).join(" → ");
  setImage("after-image", imageryData.dates[last].image);
  byId("after-image").alt = dateLabel(last) + " 둔촌동 일대 국토위성 영상";
  byId("after-label").textContent = dateLabel(last);
  byId("layers").disabled = !comparable;
  byId("modes").hidden = !comparable;
  byId("summary").hidden = !comparable;
  byId("empty-summary").hidden = comparable;

  if (comparable) {
    setImage("before-image", imageryData.dates[first].image);
    byId("before-label").textContent = dateLabel(first);
    setImage("change-image", activePair.change);
    setImage("excluded-image", activePair.excluded);
    byId("candidate-count").textContent = formatNumber.format(activePair.changedPixels);
    byId("candidate-share").textContent =
      (100 * activePair.changedPixels / activePair.validPixels).toFixed(4) + "%";
    byId("focus-change").disabled = !activePair.focus;
  }

  renderLayers();
}

function renderLayers() {
  const splitView = Boolean(activePair && mode === "compare");
  const split = Number(byId("split").value);
  const opacity = Number(byId("opacity").value);
  byId("before-view").hidden = !splitView;
  byId("before-label").hidden = !splitView || split === 0;
  byId("after-label").hidden = splitView && split === 100;
  byId("slider-row").hidden = !splitView;
  byId("divider").hidden = !splitView || split === 0 || split === 100;
  byId("divider").style.left = split + "%";
  byId("after-view").style.clipPath = splitView ? "inset(0 0 0 " + split + "%)" : "none";
  byId("change-image").hidden = !activePair || !byId("show-change").checked;
  byId("excluded-image").hidden = !activePair || !byId("show-excluded").checked;
  byId("change-image").style.opacity = opacity / 100;
  byId("excluded-image").style.opacity = opacity / 125;
  byId("opacity-value").textContent = opacity + "%";

  for (const button of modeButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
  }
}

for (const button of dateButtons) {
  button.addEventListener("click", () => {
    const date = button.dataset.date;
    const index = selected.indexOf(date);
    if (index !== -1 && selected.length === 1) return;
    if (index !== -1) {
      selected.splice(index, 1);
    } else {
      if (selected.length === 2) selected.shift();
      selected.push(date);
    }
    mode = "result";
    renderDates();
  });
}

for (const button of modeButtons) {
  button.addEventListener("click", () => {
    mode = button.dataset.mode;
    renderLayers();
  });
}

for (const id of ["show-change", "show-excluded", "split", "opacity"]) {
  byId(id).addEventListener("input", renderLayers);
}

const clamp = (value, low, high) => Math.max(low, Math.min(value, high));
const fitScale = () => Math.min(viewport.clientWidth / w, viewport.clientHeight / h);

function renderCamera() {
  const scale = fitScale() * zoom;
  if (scale <= 0) return;

  const visibleHalfWidth = Math.min(w / 2, viewport.clientWidth / scale / 2);
  const visibleHalfHeight = Math.min(h / 2, viewport.clientHeight / scale / 2);
  centerX = clamp(centerX, visibleHalfWidth, w - visibleHalfWidth);
  centerY = clamp(centerY, visibleHalfHeight, h - visibleHalfHeight);
  const left = viewport.clientWidth / 2 - centerX * scale;
  const top = viewport.clientHeight / 2 - centerY * scale;
  for (const layer of imagery) {
    layer.style.transform = "translate(" + left + "px, " + top + "px) scale(" + scale + ")";
  }
  viewport.classList.toggle("zoomed", zoom > 1);
  byId("zoom-level").textContent = Math.round(100 * zoom) + "%";
  byId("zoom-in").disabled = zoom >= zoomLimit;
  byId("zoom-out").disabled = zoom <= 1;
  byId("reset-view").disabled = zoom <= 1;
}

function adjustZoom(factor) {
  zoom = clamp(zoom * factor, 1, zoomLimit);
  renderCamera();
}

function resetView() {
  zoom = 1;
  centerX = w / 2;
  centerY = h / 2;
  renderCamera();
}

byId("zoom-in").addEventListener("click", () => adjustZoom(1.5));
byId("zoom-out").addEventListener("click", () => adjustZoom(1 / 1.5));
byId("reset-view").addEventListener("click", resetView);
byId("focus-change").addEventListener("click", () => {
  if (!activePair || !activePair.focus) return;
  const [x, y, width, height] = activePair.focus;
  const scale = fitScale();
  if (scale <= 0) return;
  centerX = x;
  centerY = y;
  zoom = clamp(Math.min(
    viewport.clientWidth / Math.max(width * 2.4, 48),
    viewport.clientHeight / Math.max(height * 2.4, 48),
  ) / scale, 1, zoomLimit);
  byId("show-change").checked = true;
  mode = "result";
  renderLayers();
  renderCamera();
  viewport.focus({preventScroll: true});
});

viewport.addEventListener("pointerdown", event => {
  if (zoom <= 1 || !event.isPrimary || event.button !== 0 || event.target.closest("button")) return;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  viewport.setPointerCapture(event.pointerId);
  viewport.classList.add("dragging");
});

viewport.addEventListener("pointermove", event => {
  if (!drag || drag.id !== event.pointerId) return;
  const scale = fitScale() * zoom;
  centerX -= (event.clientX - drag.x) / scale;
  centerY -= (event.clientY - drag.y) / scale;
  drag.x = event.clientX;
  drag.y = event.clientY;
  renderCamera();
});

for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  viewport.addEventListener(type, event => {
    if (!drag || drag.id !== event.pointerId) return;
    drag = null;
    viewport.classList.remove("dragging");
  });
}

viewport.addEventListener("keydown", event => {
  if (event.target !== viewport) return;
  const step = 55 / (fitScale() * zoom);
  switch (event.key) {
    case "+":
    case "=": adjustZoom(1.5); break;
    case "-": adjustZoom(1 / 1.5); break;
    case "0": resetView(); break;
    case "ArrowLeft": centerX -= step; break;
    case "ArrowRight": centerX += step; break;
    case "ArrowUp": centerY -= step; break;
    case "ArrowDown": centerY += step; break;
    default: return;
  }
  event.preventDefault();
  renderCamera();
});

new ResizeObserver(renderCamera).observe(viewport);
renderDates();
renderCamera();
