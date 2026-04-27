const canvas = document.querySelector("#digCanvas");
const ctx = canvas.getContext("2d");

const restartBtn = document.querySelector("#restartBtn");
const toolButtons = document.querySelectorAll(".tool");
const layerNameEl = document.querySelector("#layerName");
const progressTextEl = document.querySelector("#progressText");
const relicEls = [
  document.querySelector(".relic1"),
  document.querySelector(".relic2"),
  document.querySelector(".relic3")
];

// V1.1：为每一层补充名称与对应工具。信息栏会随触摸/拖动位置实时更新。
const layers = [
  { name: "沙土层", tool: "tool1", threshold: 0.34 },
  { name: "黏土层", tool: "tool2", threshold: 0.34 },
  { name: "根基层", tool: "tool3", threshold: 0.32 }
];

let currentTool = "tool1";
let currentLayerIndex = 0;
let found = [false, false, false];
let isDrawing = false;
let canPlay = false;
let dragGhost = null;
let draggingTool = null;

addPopupStyle();
resizeCanvas();
updateStatus(0);

showImagePopup({
  imageName: "welcome.png",
  position: "bottom-right",
  size: "welcome-large",
  onClose: () => {
    showImagePopup({
      imageName: "explain.png",
      position: "center",
      onClose: () => {
        canPlay = true;
        updateStatus(currentLayerIndex);
      }
    });
  }
});

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;

  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawCover();
  updateStatus(currentLayerIndex);
}

function drawCover() {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const rowH = h / 3;

  ctx.clearRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";

  drawLayer(0, rowH, "#e8cf93", "#d9b46f");
  drawLayer(1, rowH, "#8c6d48", "#6c4d31");
  drawLayer(2, rowH, "#4c301d", "#2f1d11");
}

function drawLayer(index, rowH, colorA, colorB) {
  const w = canvas.clientWidth;
  const y = index * rowH;
  const gradient = ctx.createLinearGradient(0, y, 0, y + rowH);

  gradient.addColorStop(0, colorA);
  gradient.addColorStop(1, colorB);

  ctx.fillStyle = gradient;
  ctx.fillRect(0, y, w, rowH);

  ctx.strokeStyle = "rgba(255,255,255,.92)";
  ctx.lineWidth = 3;
  ctx.strokeRect(0, y, w, rowH);

  const dots = index === 0 ? 120 : index === 1 ? 75 : 45;

  for (let i = 0; i < dots; i++) {
    ctx.fillStyle = index === 0
      ? "rgba(126, 93, 46, .22)"
      : "rgba(35, 22, 14, .24)";

    ctx.beginPath();
    ctx.arc(
      Math.random() * w,
      y + Math.random() * rowH,
      Math.random() * 1.6 + .4,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  if (index > 0) {
    ctx.strokeStyle = "rgba(25,15,8,.26)";
    ctx.lineWidth = 1.2;

    for (let i = 0; i < 8; i++) {
      const x = Math.random() * w;
      const yy = y + Math.random() * rowH;

      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.bezierCurveTo(x + 18, yy - 10, x - 12, yy + 26, x + 28, yy + 40);
      ctx.stroke();
    }
  }
}

function updateStatus(layerIndex = currentLayerIndex) {
  currentLayerIndex = Math.min(2, Math.max(0, layerIndex));

  if (layerNameEl) {
    const layer = layers[currentLayerIndex];
    layerNameEl.textContent = found[currentLayerIndex]
      ? `${layer.name} ✓`
      : layer.name;
  }

  if (progressTextEl) {
    progressTextEl.textContent = `${found.filter(Boolean).length}/${layers.length}`;
  }
}

function nextUnfoundLayerIndex() {
  const index = found.findIndex(v => !v);
  return index === -1 ? layers.length - 1 : index;
}

function getPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top
  };
}

function getLayerIndex(y) {
  return Math.min(2, Math.max(0, Math.floor(y / (canvas.clientHeight / 3))));
}

function dig(x, y) {
  if (!canPlay) return;

  const index = getLayerIndex(y);
  updateStatus(index);

  if (found[index]) return;

  const rightTool = currentTool === layers[index].tool;
  const radius = rightTool ? 36 : 13;

  ctx.save();
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  checkProgress(index);
}

function checkProgress(index) {
  const w = canvas.width;
  const rowH = Math.floor(canvas.height / 3);
  const y = Math.floor(index * rowH);
  const data = ctx.getImageData(0, y, w, rowH).data;

  let cleared = 0;
  const total = data.length / 4;

  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 20) cleared++;
  }

  if (cleared / total >= layers[index].threshold && !found[index]) {
    found[index] = true;
    relicEls[index].classList.add("show");
    updateStatus(index);

    // 完成当前层后，短暂展示“已完成”，再自动切到下一未完成岩层。
    if (!found.every(Boolean)) {
      window.setTimeout(() => updateStatus(nextUnfoundLayerIndex()), 520);
    }

    if (found.every(Boolean)) {
      canPlay = false;
      updateStatus(index);

      setTimeout(() => {
        showImagePopup({
          imageName: "congratulations.png",
          position: "bottom-left",
          size: "large",
          onClose: showStampPopup
        });
      }, 650);
    }
  }
}

canvas.addEventListener("pointerdown", (event) => {
  if (!canPlay) return;
  isDrawing = true;
  const point = getPoint(event);
  dig(point.x, point.y);
});

canvas.addEventListener("pointermove", (event) => {
  const point = getPoint(event);
  updateStatus(getLayerIndex(point.y));

  if (!isDrawing) return;
  event.preventDefault();
  dig(point.x, point.y);
});

window.addEventListener("pointerup", () => {
  isDrawing = false;
});

toolButtons.forEach((button) => {
  button.addEventListener("click", () => selectTool(button.dataset.tool));

  button.addEventListener("pointerdown", (event) => {
    if (!canPlay) return;

    event.preventDefault();
    selectTool(button.dataset.tool);

    draggingTool = button;
    dragGhost = button.cloneNode(true);
    dragGhost.classList.add("dragging-tool");
    document.body.appendChild(dragGhost);

    moveDragGhost(event.clientX, event.clientY);
  });
});

window.addEventListener("pointermove", (event) => {
  if (!dragGhost) return;
  moveDragGhost(event.clientX, event.clientY);

  const rect = canvas.getBoundingClientRect();
  const onCanvas =
    event.clientX >= rect.left &&
    event.clientX <= rect.right &&
    event.clientY >= rect.top &&
    event.clientY <= rect.bottom;

  if (onCanvas) {
    updateStatus(getLayerIndex(event.clientY - rect.top));
  }
});

window.addEventListener("pointerup", (event) => {
  if (!dragGhost || !draggingTool) return;

  const rect = canvas.getBoundingClientRect();
  const onCanvas =
    event.clientX >= rect.left &&
    event.clientX <= rect.right &&
    event.clientY >= rect.top &&
    event.clientY <= rect.bottom;

  if (onCanvas && canPlay) {
    dig(event.clientX - rect.left, event.clientY - rect.top);
  }

  dragGhost.remove();
  dragGhost = null;
  draggingTool = null;
});

function selectTool(toolName) {
  currentTool = toolName;
  toolButtons.forEach(button => {
    button.classList.toggle("active", button.dataset.tool === toolName);
  });

  const layerIndex = layers.findIndex(layer => layer.tool === toolName);
  if (layerIndex >= 0) updateStatus(layerIndex);
}

function moveDragGhost(x, y) {
  dragGhost.style.left = `${x}px`;
  dragGhost.style.top = `${y}px`;
}

if (restartBtn) {
  restartBtn.onclick = resetGame;
}

function resetGame() {
  found = [false, false, false];
  canPlay = true;
  currentLayerIndex = 0;
  selectTool("tool1");

  relicEls.forEach(el => el.classList.remove("show"));
  drawCover();
  updateStatus(0);
}

window.addEventListener("resize", resizeCanvas);

function showImagePopup({ imageName, position = "center", size = "normal", onClose }) {
  const overlay = document.createElement("div");
  overlay.className = `story-overlay ${position}`;
  overlay.innerHTML = `<div class="story-card ${size}"><img src="./public/${imageName}" alt="弹窗提示"></div>`;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add("show"));
  overlay.addEventListener("click", () => closePopup(overlay, onClose), { once: true });
}

function closePopup(overlay, onClose) {
  overlay.classList.remove("show");
  overlay.classList.add("hide");
  setTimeout(() => {
    overlay.remove();
    if (typeof onClose === "function") onClose();
  }, 320);
}

function showStampPopup() {
  const overlay = document.createElement("div");
  overlay.className = "story-overlay center stamp-overlay";
  overlay.innerHTML = `<div class="stamp-card"><div class="stamp-seal"><span>探索完成</span></div><h2>获得【冈】字印章</h2><p>你已发现古冈身遗址线索，读懂海陆变迁留下的历史层理。</p></div>`;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => {
    overlay.classList.add("show");
    setTimeout(() => overlay.querySelector(".stamp-seal").classList.add("hit"), 260);
  });
  overlay.addEventListener("click", () => closePopup(overlay, () => { canPlay = false; }), { once: true });
}

function addPopupStyle() {
  const style = document.createElement("style");
  style.innerHTML = `.story-overlay{position:fixed;inset:0;z-index:9999;display:flex;padding:24px;background:rgba(0,0,0,.08);opacity:0;pointer-events:auto;transition:opacity .32s ease,background .32s ease}.story-overlay.show{opacity:1;background:rgba(0,0,0,.12)}.story-overlay.hide{opacity:0;background:rgba(0,0,0,0)}.story-overlay.center{align-items:center;justify-content:center}.story-overlay.bottom-right{align-items:flex-end;justify-content:center;padding-bottom:112px;padding-left:24px;padding-right:24px}.story-overlay.bottom-left{align-items:flex-end;justify-content:flex-start;padding-bottom:76px;padding-left:max(18px,calc((100vw - 390px)/2 + 18px))}.story-card{width:min(310px,82vw);opacity:0;transition:transform .42s cubic-bezier(.16,.9,.25,1),opacity .32s ease}.story-card.large{width:min(390px,96vw);max-width:390px}.story-card.welcome-large{width:min(420px,96vw);max-width:420px}.story-overlay.center .story-card{transform:translateY(18px) scale(.96)}.story-overlay.bottom-right .story-card{transform:translate(28px,42px) scale(.9) rotate(4deg);transform-origin:right bottom}.story-overlay.bottom-left .story-card{transform:translate(-48px,44px) scale(.88) rotate(-5deg);transform-origin:left bottom}.story-overlay.show .story-card{opacity:1;transform:translate(0,0) scale(1) rotate(0)}.story-overlay.show .story-card.large,.story-overlay.show .story-card.welcome-large{animation:rewardPop .58s cubic-bezier(.18,.95,.22,1.18) both}.story-card img{display:block;width:100%;height:auto;user-select:none;-webkit-user-drag:none;filter:drop-shadow(0 18px 34px rgba(0,0,0,.18))}.stamp-card{width:min(312px,84vw);min-height:318px;padding:34px 24px 28px;border-radius:30px;background:rgba(255,253,247,.96);text-align:center;box-shadow:0 22px 60px rgba(0,0,0,.18);opacity:0;transform:translateY(22px) scale(.94);transition:transform .42s cubic-bezier(.16,.9,.25,1),opacity .32s ease}.story-overlay.show .stamp-card{opacity:1;transform:translateY(0) scale(1)}.stamp-seal{width:138px;height:138px;margin:0 auto 20px;border:5px solid #0b8c7d;border-radius:50%;color:#0b8c7d;display:grid;place-items:center;font-size:25px;font-weight:900;letter-spacing:4px;background:rgba(11,140,125,.08);opacity:0;transform:rotate(-12deg) scale(1.72);filter:blur(1px)}.stamp-seal.hit{animation:stampHit .68s cubic-bezier(.18,.95,.22,1.18) forwards}.stamp-card h2{margin:0 0 8px;font-size:22px;line-height:1.25}.stamp-card p{margin:0;color:#777;font-size:14px;line-height:1.7}@keyframes rewardPop{0%{opacity:0;transform:translate(-56px,54px) scale(.82) rotate(-7deg)}64%{opacity:1;transform:translate(0,0) scale(1.05) rotate(1deg)}100%{opacity:1;transform:translate(0,0) scale(1) rotate(0)}}@keyframes stampHit{0%{opacity:0;transform:rotate(-18deg) scale(1.85);filter:blur(1.2px)}52%{opacity:1;transform:rotate(-10deg) scale(.86);filter:blur(0)}72%{transform:rotate(-10deg) scale(1.07)}100%{opacity:1;transform:rotate(-10deg) scale(1);filter:blur(0)}}`;
  document.head.appendChild(style);
}
