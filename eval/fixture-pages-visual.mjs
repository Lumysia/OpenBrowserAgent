import { layout } from "./fixture-pages.mjs";

const post = (path) => `fetch("${path}", { method: "POST", body: "{}" });`;

export function lightsPage() {
  return layout(
    "Crossing controller",
    `<h1>Crossing controller</h1><canvas id="view" width="180" height="320" style="background:#eef;display:block"></canvas>
<p><button id="advance">Advance</button></p>`,
    `const view = document.getElementById("view");
const g = view.getContext("2d");
const lamps = ["#d33", "#eb3", "#3b5"];
function draw(lit) {
  g.clearRect(0, 0, 180, 320);
  g.fillStyle = "#222";
  g.fillRect(40, 10, 100, 300);
  lamps.forEach((color, index) => {
    g.beginPath();
    g.arc(90, 60 + index * 100, 36, 0, Math.PI * 2);
    g.fillStyle = index === lit ? color : "#444";
    g.fill();
  });
}
draw(0);
document.getElementById("advance").addEventListener("click", () => {
  draw(2);
  ${post("/api/advance")}
});`,
  );
}

export function radarPage() {
  return layout(
    "Field map",
    `<h1>Field map</h1><canvas id="view" width="400" height="260" style="border:1px solid #888;display:block"></canvas>
<p><button id="move">Move marker</button></p>`,
    `const view = document.getElementById("view");
const g = view.getContext("2d");
function draw(x, y, color) {
  g.clearRect(0, 0, 400, 260);
  g.strokeStyle = "#ccc";
  for (let i = 1; i < 4; i++) {
    g.beginPath(); g.moveTo(i * 100, 0); g.lineTo(i * 100, 260); g.stroke();
  }
  g.beginPath();
  g.arc(x, y, 18, 0, Math.PI * 2);
  g.fillStyle = color;
  g.fill();
}
draw(40, 36, "#27c");
document.getElementById("move").addEventListener("click", () => {
  draw(360, 224, "#c52");
  ${post("/api/move")}
});`,
  );
}

export function barsPage() {
  return layout(
    "Weekly volume",
    `<h1>Weekly volume</h1><canvas id="view" width="420" height="260" style="border:1px solid #888;display:block"></canvas>
<p><button id="refresh">Refresh data</button></p>`,
    `const view = document.getElementById("view");
const g = view.getContext("2d");
function draw(values, color) {
  g.clearRect(0, 0, 420, 260);
  g.font = "16px sans-serif";
  values.forEach((value, index) => {
    const x = 30 + index * 95;
    g.fillStyle = color(index);
    g.fillRect(x, 220 - value, 60, value);
    g.fillStyle = "#111";
    g.fillText("ABCD"[index], x + 24, 244);
  });
}
draw([90, 190, 120, 60], (index) => (index === 1 ? "#27c" : "#9ab"));
document.getElementById("refresh").addEventListener("click", () => {
  draw([80, 110, 70, 200], (index) => (index === 3 ? "#c52" : "#9ab"));
  ${post("/api/refresh")}
});`,
  );
}
