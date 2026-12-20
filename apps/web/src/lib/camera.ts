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
  const jpeg = canvas.toDataURL("image/jpeg", square ? 0.90 : 0.93);
  return jpeg.startsWith("data:image/jpeg;base64,") ? jpeg : null;
}

export function stopCamera(stream: MediaStream | null) {
  stream?.getTracks().forEach(track => track.stop());
}
