export function supportsNativeCamera(input: HTMLInputElement, agent: string, touchPoints: number) {
  return "capture" in input && (/Android|iPhone|iPad|iPod/i.test(agent) ||
    (/Macintosh/i.test(agent) && touchPoints > 1));
}

export function requestCamera(devices: MediaDevices | undefined, preferRear = true) {
  if (!devices?.getUserMedia) throw new Error("Camera unavailable");
  return devices.getUserMedia({
    audio: false,
    video: preferRear ? { facingMode: { ideal: "environment" } } : true,
  });
}

export function captureFrame(video: HTMLVideoElement, canvas: HTMLCanvasElement, crop?: string) {
  const { videoWidth: width, videoHeight: height } = video;
  if (!width || !height || video.readyState < 2) return null;
  // Match the square preview and the maize model's center crop before JPEG encoding.
  // Other crops retain the full frame for the general vision service.
  const square = crop === "Maize";
  const side = Math.min(width, height);
  const scale = Math.min(1, 1280 / Math.max(width, height));
  canvas.width = square ? Math.min(side, 256) : Math.max(1, Math.round(width * scale));
  canvas.height = square ? canvas.width : Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) return null;
  if (square) {
    context.drawImage(video, (width - side) / 2, (height - side) / 2, side, side,
      0, 0, canvas.width, canvas.height);
  } else {
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
  }
  if (square) prepareMaizeFrame(canvas);
  const jpeg = canvas.toDataURL("image/jpeg", square ? 0.90 : 0.93);
  return jpeg.startsWith("data:image/jpeg;base64,") ? jpeg : null;
}

export function stopCamera(stream: MediaStream | null) {
  stream?.getTracks().forEach(track => track.stop());
}

// Tighten framing only when a nearly neutral border dominates one side.
// Keep centered leaves, scattered foliage and low-colour photos intact.
export function focusLeaf(canvas: HTMLCanvasElement) {
  const { width: w, height: h } = canvas;
  const ctx = canvas.getContext("2d");
  if (!ctx || w !== h || w < 256 || !ctx.getImageData) return false;
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const border = Math.floor(w / 3);
  const sides = [0, 0, 0, 0];
  let count = 0, sumX = 0, sumY = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const r = pixels[i], g = pixels[i+1], b = pixels[i+2];
    const x = (i / 4) % w, y = Math.floor(i / 4 / w);
    if (g > r + 5 && g > b + 5) {
      count++;
      sumX += x;
      sumY += y;
    }
    if (Math.max(r,g,b) - Math.min(r,g,b) < 30) {
      if (x < border) sides[0]++;
      if (x >= w - border) sides[1]++;
      if (y < border) sides[2]++;
      if (y >= h - border) sides[3]++;
    }
  }
  if (count < w*h*0.08 || Math.max(...sides) < border*w*0.85) return false;
  if (Math.max(Math.abs(sumX/count - w/2), Math.abs(sumY/count - h/2)) < w/6) return false;
  const size = w - border;
  const origin = (sum: number) => Math.max(0, Math.min(border, Math.round(sum/count - size/2)));
  const left = origin(sumX), top = origin(sumY);
  let kept = 0;
  for (let y = top; y < top + size; y++) {
    for (let x = left; x < left + size; x++) {
      const i = 4*(y*w+x);
      if (pixels[i+1] > pixels[i]+5 && pixels[i+1] > pixels[i+2]+5) kept++;
    }
  }
  if (kept < count * 0.80) return false;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(canvas, left, top, size, size, 0, 0, w, h);
  return true;
}

export function cameraFailure(error: unknown) {
  const name = error instanceof Error ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "permission";
  if (name === "NotReadableError" || name === "AbortError") return "busy";
  return "unavailable";
}

// Keep the full field of view. A folded leaf can have a bright and a shaded
// half with fine vertical veins. Align that structure horizontally for the
// directional model, only when both texture and lighting support the axis.
export function prepareMaizeFrame(canvas: HTMLCanvasElement) {
  if (focusLeaf(canvas)) return true;
  const w = canvas.width;
  const ctx = canvas.getContext("2d");
  if (w !== canvas.height || w < 256 || !ctx?.getImageData) return false;
  const data = ctx.getImageData(0, 0, w, w).data;
  const margin = Math.floor(w / 8);
  let dx = 0, dy = 0, left = 0, right = 0, green = 0;
  for (let y = margin; y < w - margin; y++) {
    for (let x = margin; x < w - margin; x++) {
      const i = 4 * (y * w + x) + 1;
      if (data[i] > Math.max(data[i-1], data[i+1]) + 5) green++;
      if (x < w / 2) left += data[i]; else right += data[i];
      dx += Math.abs(data[i+4] - data[i-4]);
      dy += Math.abs(data[i+4*w] - data[i-4*w]);
    }
  }
  if (green < (w - 2 * margin) ** 2 / 4 || dx <= 1.2 * dy ||
      Math.max(left, right) <= 1.5 * Math.min(left, right)) return false;
  ctx.save();
  ctx.translate(w, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(canvas, 0, 0);
  ctx.restore();
  return true;
}

// Some embedded browsers never resolve the permission prompt. Restart the
// deadline when a stream arrives so a slow user still gets a full preview wait.
export function watchCameraStartup(hasStream: boolean, onTimeout: () => void) {
  const timer = setTimeout(onTimeout, hasStream ? 15_000 : 20_000);
  return () => clearTimeout(timer);
}
