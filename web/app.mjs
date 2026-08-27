import { compileProject } from "./core/compile.mjs";
import { MountScribeError } from "./core/errors.mjs";

const referenceLabels = ["top-left", "top-right", "bottom-right", "bottom-left"];
const MAX_IMAGE_DIMENSION = 16_384;
const MAX_IMAGE_PIXELS = 40_000_000;
const elements = Object.fromEntries(
  [
    "annotation-canvas",
    "canvas-empty",
    "download-project",
    "download-svg",
    "generate",
    "hole-diameter",
    "hole-id",
    "hole-list",
    "hole-unit",
    "image-file",
    "load-demo",
    "mirror-wall",
    "padding",
    "point-progress",
    "project-name",
    "reference-height",
    "reference-unit",
    "reference-width",
    "reset",
    "result",
    "result-summary",
    "status",
    "template-preview",
    "undo",
  ].map((id) => [id, document.getElementById(id)]),
);

const canvas = elements["annotation-canvas"];
const drawing = canvas.getContext("2d");
const state = {
  image: null,
  imageUrl: null,
  referencePoints: [],
  holes: [],
  keyboardPoint: [canvas.width / 2, canvas.height / 2],
  generatedUrls: [],
};

function announce(message, kind = "info") {
  elements.status.textContent = message;
  elements.status.dataset.kind = kind;
}

function revokeGeneratedUrls() {
  for (const url of state.generatedUrls) {
    URL.revokeObjectURL(url);
  }
  state.generatedUrls = [];
}

function resetOutput() {
  revokeGeneratedUrls();
  elements.result.hidden = true;
  elements["template-preview"].removeAttribute("src");
}

function currentTarget() {
  if (state.referencePoints.length < 4) {
    return `Reference ${state.referencePoints.length + 1}/4: ${referenceLabels[state.referencePoints.length]}`;
  }
  return `Hole ${state.holes.length + 1}: ${elements["hole-id"].value.trim() || "enter an ID"}`;
}

function updateControls() {
  const hasImage = state.image !== null;
  const hasMarks = state.referencePoints.length + state.holes.length > 0;
  elements.undo.disabled = !hasMarks;
  elements.reset.disabled = !hasMarks;
  elements.generate.disabled = !(hasImage && state.referencePoints.length === 4 && state.holes.length > 0);
  elements["point-progress"].textContent = hasImage ? currentTarget() : "Load a photo to begin.";

  elements["hole-list"].replaceChildren(
    ...state.holes.map((hole) => {
      const item = document.createElement("li");
      item.textContent = `${hole.id} · ${hole.diameter} ${hole.unit} · (${Math.round(hole.center[0])}, ${Math.round(hole.center[1])}) px`;
      return item;
    }),
  );
}

function drawPoint([x, y], label, color) {
  drawing.save();
  drawing.strokeStyle = color;
  drawing.fillStyle = color;
  drawing.lineWidth = Math.max(2, canvas.width / 480);
  drawing.beginPath();
  drawing.arc(x, y, Math.max(7, canvas.width / 100), 0, Math.PI * 2);
  drawing.stroke();
  drawing.beginPath();
  drawing.moveTo(x - 14, y);
  drawing.lineTo(x + 14, y);
  drawing.moveTo(x, y - 14);
  drawing.lineTo(x, y + 14);
  drawing.stroke();
  drawing.font = `700 ${Math.max(14, canvas.width / 55)}px system-ui`;
  drawing.fillText(label, x + 16, y - 14);
  drawing.restore();
}

function render() {
  drawing.clearRect(0, 0, canvas.width, canvas.height);
  if (state.image === null) {
    return;
  }
  drawing.drawImage(state.image, 0, 0, canvas.width, canvas.height);
  if (state.referencePoints.length > 1) {
    drawing.save();
    drawing.strokeStyle = "#f4c95d";
    drawing.lineWidth = Math.max(3, canvas.width / 320);
    drawing.setLineDash([14, 9]);
    drawing.beginPath();
    drawing.moveTo(...state.referencePoints[0]);
    for (const point of state.referencePoints.slice(1)) {
      drawing.lineTo(...point);
    }
    if (state.referencePoints.length === 4) {
      drawing.closePath();
    }
    drawing.stroke();
    drawing.restore();
  }
  state.referencePoints.forEach((point, index) => drawPoint(point, `${index + 1}`, "#f4c95d"));
  state.holes.forEach((hole) => drawPoint(hole.center, hole.id, "#ff6b55"));

  if (document.activeElement === canvas) {
    const [x, y] = state.keyboardPoint;
    drawing.save();
    drawing.strokeStyle = "#ffffff";
    drawing.lineWidth = 2;
    drawing.setLineDash([5, 5]);
    drawing.beginPath();
    drawing.moveTo(x - 24, y);
    drawing.lineTo(x + 24, y);
    drawing.moveTo(x, y - 24);
    drawing.lineTo(x, y + 24);
    drawing.stroke();
    drawing.restore();
  }
}

function nextHoleId() {
  return `hole-${String(state.holes.length + 1).padStart(2, "0")}`;
}

function addPoint(point) {
  resetOutput();
  if (state.referencePoints.length < 4) {
    state.referencePoints.push(point);
    announce(`Placed reference ${state.referencePoints.length}/4 (${referenceLabels[state.referencePoints.length - 1]}).`);
  } else {
    const id = elements["hole-id"].value.trim();
    const diameter = Number(elements["hole-diameter"].value);
    const unit = elements["hole-unit"].value;
    if (id.length === 0) {
      announce("Enter a hole ID before placing the point.", "error");
      return;
    }
    if (state.holes.some((hole) => hole.id === id)) {
      announce(`Hole ID “${id}” is already used.`, "error");
      return;
    }
    if (!Number.isFinite(diameter) || diameter <= 0) {
      announce("Hole diameter must be greater than zero.", "error");
      return;
    }
    state.holes.push({ id, center: point, diameter, unit });
    elements["hole-id"].value = nextHoleId();
    announce(`Placed hole “${id}”.`);
  }
  state.keyboardPoint = [...point];
  updateControls();
  render();
}

function canvasPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  return [
    ((event.clientX - bounds.left) / bounds.width) * canvas.width,
    ((event.clientY - bounds.top) / bounds.height) * canvas.height,
  ];
}

function resetAnnotations() {
  state.referencePoints = [];
  state.holes = [];
  elements["hole-id"].value = "hole-01";
  resetOutput();
  updateControls();
  render();
}

function loadImage(source, { demo = false } = {}) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => {
      if (
        image.naturalWidth > MAX_IMAGE_DIMENSION ||
        image.naturalHeight > MAX_IMAGE_DIMENSION ||
        image.naturalWidth * image.naturalHeight > MAX_IMAGE_PIXELS
      ) {
        if (source.startsWith("blob:")) {
          URL.revokeObjectURL(source);
        }
        reject(new Error("Image dimensions must be at most 16,384 px per side and 40 megapixels."));
        return;
      }
      if (state.imageUrl !== null) {
        URL.revokeObjectURL(state.imageUrl);
      }
      state.image = image;
      state.imageUrl = source.startsWith("blob:") ? source : null;
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      state.keyboardPoint = [canvas.width / 2, canvas.height / 2];
      elements["canvas-empty"].hidden = true;
      if (demo) {
        elements["project-name"].value = "Workshop router backplate";
        elements["reference-width"].value = "300";
        elements["reference-height"].value = "200";
        elements["reference-unit"].value = "mm";
        elements["hole-diameter"].value = "5";
        elements["hole-unit"].value = "mm";
      }
      resetAnnotations();
      announce(`Loaded ${image.naturalWidth} × ${image.naturalHeight} local image. Place the top-left reference corner.`);
      resolve();
    }, { once: true });
    image.addEventListener("error", () => {
      if (source.startsWith("blob:")) {
        URL.revokeObjectURL(source);
      }
      reject(new Error("The selected image could not be decoded."));
    }, { once: true });
    image.src = source;
  });
}

function projectFromControls() {
  return {
    format_version: 1,
    name: elements["project-name"].value,
    capture: {
      width_px: canvas.width,
      height_px: canvas.height,
      view: "mounting_face",
    },
    reference: {
      width: Number(elements["reference-width"].value),
      height: Number(elements["reference-height"].value),
      unit: elements["reference-unit"].value,
      corners_px: state.referencePoints,
    },
    holes: state.holes.map((hole) => ({
      id: hole.id,
      center_px: hole.center,
      diameter: hole.diameter,
      unit: hole.unit,
    })),
    template: {
      padding_mm: Number(elements.padding.value),
      mirror_for_wall: elements["mirror-wall"].checked,
    },
  };
}

function attachDownload(element, content, type, filename) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  state.generatedUrls.push(url);
  element.href = url;
  element.download = filename;
}

function generate() {
  resetOutput();
  try {
    const project = projectFromControls();
    const compiled = compileProject(project);
    const basename = project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "mountscribe";
    attachDownload(
      elements["download-project"],
      `${JSON.stringify(project, null, 2)}\n`,
      "application/json",
      `${basename}.mountscribe.json`,
    );
    attachDownload(elements["download-svg"], compiled.templateSvg, "image/svg+xml", `${basename}-template.svg`);
    const previewUrl = URL.createObjectURL(new Blob([compiled.templateSvg], { type: "image/svg+xml" }));
    state.generatedUrls.push(previewUrl);
    elements["template-preview"].src = previewUrl;
    elements["result-summary"].textContent = `${compiled.report.holes.length} holes · ${compiled.report.templateMm.width.toFixed(1)} × ${compiled.report.templateMm.height.toFixed(1)} mm · ${compiled.report.orientation.replaceAll("_", " ")}`;
    elements.result.hidden = false;
    announce("Project validated and wall-view SVG compiled locally.", "success");
    elements.result.scrollIntoView({ behavior: "smooth", block: "nearest" });
  } catch (error) {
    if (!(error instanceof MountScribeError)) {
      throw error;
    }
    announce(error.message, "error");
  }
}

elements["load-demo"].addEventListener("click", async () => {
  try {
    await loadImage("./examples/router-photo.svg", { demo: true });
  } catch (error) {
    announce(error.message, "error");
  }
});

elements["image-file"].addEventListener("change", async (event) => {
  const [file] = event.target.files;
  if (file === undefined) {
    return;
  }
  if (!file.type.startsWith("image/") || file.size > 20 * 1024 * 1024) {
    announce("Choose an image file no larger than 20 MiB.", "error");
    return;
  }
  try {
    await loadImage(URL.createObjectURL(file));
  } catch (error) {
    announce(error.message, "error");
  }
});

canvas.addEventListener("click", (event) => {
  if (state.image === null) {
    announce("Load a photo before placing points.", "error");
    return;
  }
  addPoint(canvasPoint(event));
});

canvas.addEventListener("focus", render);
canvas.addEventListener("blur", render);
canvas.addEventListener("keydown", (event) => {
  if (state.image === null) {
    return;
  }
  const step = event.shiftKey ? 10 : 1;
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
    event.preventDefault();
    const [x, y] = state.keyboardPoint;
    state.keyboardPoint = [
      Math.min(canvas.width, Math.max(0, x + (event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0))),
      Math.min(canvas.height, Math.max(0, y + (event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0))),
    ];
    render();
  } else if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    addPoint([...state.keyboardPoint]);
  }
});

elements.undo.addEventListener("click", () => {
  if (state.holes.length > 0) {
    state.holes.pop();
    elements["hole-id"].value = nextHoleId();
  } else {
    state.referencePoints.pop();
  }
  resetOutput();
  updateControls();
  render();
  announce("Removed the most recent point.");
});
elements.reset.addEventListener("click", () => {
  resetAnnotations();
  announce("Cleared all annotation points.");
});
elements.generate.addEventListener("click", generate);

for (const id of ["project-name", "reference-width", "reference-height", "reference-unit", "mirror-wall", "padding"]) {
  elements[id].addEventListener("change", resetOutput);
}

updateControls();
render();
