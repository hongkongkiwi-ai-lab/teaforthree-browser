import { allow } from "./rules.js";
export async function screenshot(expected) {
  const [before] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });
  if (!before?.url || !/^https?:/.test(before.url))
    throw Error("Grant this web tab using the toolbar icon first.");
  if (expected && (expected.id !== before.id || expected.url !== before.url))
    throw Error("Capture target changed.");
  await allow(before.url);
  const data = await chrome.tabs.captureVisibleTab(before.windowId, {
    format: "png",
  });
  const [after] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });
  if (!after || before.id !== after.id || before.url !== after.url)
    throw Error("Tab changed during capture. Try again.");
  return data;
}
export function readImage(file) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 10485760
  )
    throw Error("Choose a PNG, JPEG or WebP up to 10 MB.");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(Error("Image could not be read."));
    reader.readAsDataURL(file);
  });
}
export function previewImage(url) {
  const img = document.createElement("img");
  img.src = url;
  img.alt = "Image to share with T3";
  return img;
}
export async function crop(url, confirm) {
  const image = previewImage(url);
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  if (canvas.width * canvas.height > 32000000)
    throw Error("Image too large. Choose a smaller image.");
  const ctx = canvas.getContext("2d");
  const point = (e) => {
    const r = canvas.getBoundingClientRect();
    return [
      Math.round(
        Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * canvas.width,
      ),
      Math.round(
        Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)) *
          canvas.height,
      ),
    ];
  };
  let anchor, region;
  const masks = [];
  const mask = document.createElement("button"),
    undo = document.createElement("button");
  mask.textContent = "Mask selection";
  undo.textContent = "Undo mask";
  mask.type = undo.type = "button";
  mask.onclick = () => {
    if (region) masks.push(region);
    region = null;
    render();
  };
  undo.onclick = () => {
    masks.pop();
    render();
  };
  const paint = (x = 0, y = 0) => {
    ctx.fillStyle = "#151515";
    for (const [left, top, w, h] of masks)
      ctx.fillRect(left - x, top - y, w, h);
  };
  const render = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0);
    if (region) {
      ctx.fillStyle = "#14142199";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, ...region, ...region);
    }
    paint();
    mask.disabled = !region;
    undo.disabled = !masks.length;
  };
  render();
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    anchor = point(e);
    region = null;
    render();
  };
  canvas.onpointermove = (e) => {
    if (!anchor) return;
    const [x, y] = point(e),
      [a, b] = anchor;
    region =
      Math.abs(x - a) > 4 && Math.abs(y - b) > 4
        ? [Math.min(a, x), Math.min(b, y), Math.abs(x - a), Math.abs(y - b)]
        : null;
    render();
  };
  canvas.onpointerup = canvas.onpointercancel = () => {
    anchor = null;
  };
  const hint = document.createElement("div");
  hint.textContent =
    "Drag then choose Mask selection to cover private details. Drag again to crop, or click to reset the crop. Screenshots can include private details. Check the image before sharing.";
  if (!(await confirm("Attach image", [hint, canvas, mask, undo], "Use image")))
    return;
  if (region) {
    canvas.width = region[2];
    canvas.height = region[3];
    ctx.drawImage(image, ...region, 0, 0, canvas.width, canvas.height);
    paint(...region);
  }
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (!blob || blob.size > 10485760)
    throw Error("Choose a smaller crop (up to 10 MB).");
  return { blob, url: canvas.toDataURL() };
}
