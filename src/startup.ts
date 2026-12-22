const offline = location.protocol === "file:";
const failures = {
  webgl: [
    "WebGL 2 unavailable",
    "The campus needs WebGL 2 to draw the scene. Close other graphics-heavy tabs or try a device with WebGL 2 support.",
  ],
  asset: [
    "Missing campus image",
    offline
      ? "A terrain or texture image could not be read. If retrying fails, open a fresh copy of the standalone file."
      : "A terrain or texture image did not load. Check your connection and try again.",
  ],
  context: [
    "Graphics interrupted",
    "The browser lost its connection to the graphics processor. Try again to restart at Norlin Quad.",
  ],
  scene: [
    "Campus unavailable",
    "The scene could not be drawn. Try again to restart at Norlin Quad.",
  ],
  style: [
    "Layout unavailable",
    "The campus controls could not load. Check your connection and try again.",
  ],
};

export function startupScreen(canvas: HTMLCanvasElement) {
  const screen = document.getElementById("loading")!;
  const title = document.getElementById("loadingTitle")!;
  const message = document.getElementById("loadingMessage")!;
  const retry = document.getElementById("retry")!;
  const hud = document.getElementById("hud")!;
  const panel = document.querySelector<HTMLDialogElement>("#panel")!;
  screen.dataset.started = "true";
  retry.onclick ??= () => location.reload();

  function fail(reason: keyof typeof failures) {
    // LoadingManager still reports completion after an asset error. Only a
    // fresh page may restart the scene, even if the GPU later recovers.
    if (screen.dataset.failure) return;
    screen.dataset.failure = reason;
    Object.assign(window, { __campusReady: false });
    panel.close();
    canvas.inert = hud.inert = panel.inert = true;
    screen.hidden = false;
    [title.textContent, message.textContent] = failures[reason];
    retry.hidden = false;
    retry.focus();
  }

  canvas.addEventListener("webglcontextlost", () => fail("context"));
  return {
    fail,
    get failed() {
      return !!screen.dataset.failure;
    },
    get ready() {
      return screen.hidden;
    },
    progress(loaded: number, total: number) {
      if (screen.dataset.failure || !retry.hidden) return;
      message.textContent = loaded === total ? "Drawing campus…" : `Loading campus images · ${loaded} of ${total}`;
    },
    reveal() {
      if (screen.dataset.failure) return;
      canvas.inert = hud.inert = panel.inert = false;
      screen.hidden = true;
      Object.assign(window, { __campusReady: true });
    },
  };
}
