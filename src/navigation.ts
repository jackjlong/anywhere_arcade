import { campusMap, placeName, stops, type Stop } from "./map.ts";
import { createGuide } from "./wayfinding/guide.ts";
import { createBuildingLabel } from "./wayfinding/label.ts";
import { postcard } from "./postcard.ts";
import type { CampusWorld } from "./campus.ts";
import type { Walker } from "./walk.ts";

export function setupNavigation(
  canvas: HTMLCanvasElement,
  walker: Walker,
  shot: string | null,
  world: CampusWorld,
) {
  const el = (id: string) => document.getElementById(id)!;
  const body = document.body;
  const panel = el("panel") as HTMLDialogElement;
  let playing = false;
  let capture = false;
  let hintTimer = 0;
  let lastMap = -Infinity;
  function play(value: boolean) {
    playing = value;
    body.classList.toggle("playing", value);
    el("dragHint").hidden = true;
    if (value) canvas.focus();
  }
  function hint(message: string, duration = 2300) {
    el("dragHint").textContent = message;
    el("dragHint").hidden = false;
    clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => (el("dragHint").hidden = true), duration);
  }
  function title(name: string) {
    el("place").textContent = name;
    el("place").classList.toggle("long", name.length > 15);
    el("place").classList.toggle("extended", name.length > 28);
  }
  function go(stop: Stop) {
    panel.close();
    guide.clear();
    walker.reset();
    walker.teleport(stop.x, stop.z, stop.yaw, stop.pitch);
    title(stop.title);
    play(false);
  }
  function menu() {
    title(placeName(walker.position.x, walker.position.z));
    play(false);
  }
  function resume() {
    panel.close();
    play(true);
  }
  const guide = createGuide(walker, resume, world);
  const draw = campusMap(
    el("plan") as HTMLCanvasElement,
    el("radar") as HTMLCanvasElement,
    walker,
    go,
    guide,
  );
  function show(id: string, title: string) {
    el("panelTitle").textContent = title;
    for (const section of ["destinations", "instructions", "result"]) el(section).hidden = section !== id;
    panel.showModal();
    panel.scrollTop = 0;
  }
  function map() {
    draw.open();
    show("destinations", "Campus map");
  }
  function afterRender() {
    if (!capture) return;
    capture = false;
    const name = placeName(walker.position.x, walker.position.z);
    const image = postcard(canvas, name);
    (el("preview") as HTMLImageElement).src = image;
    const save = el("save") as HTMLAnchorElement;
    save.href = image;
    save.download = "CU Boulder Sim - " + name + ".png";
    show("result", "Your postcard");
  }
  if (shot) {
    el("hud").hidden = true;
    go(stops.find((s) => s.id === shot) ?? stops[0]);
    if (shot === "west") walker.teleport(-44, -1, 1.57, 0.075);
    if (shot === "steps") walker.teleport(-43, -1, -1.57, 0.3);
    return { panel, update() {}, afterRender };
  }
  for (const [i, stop] of stops.entries()) {
    const button = document.createElement("button");
    const number = document.createElement("b");
    number.textContent = String(i + 1).padStart(2, "0");
    button.append(number, stop.title);
    button.onclick = () => go(stop);
    el("stops").append(button);
  }
  el("viewMode").onclick = () => {
    panel.close();
    walker.toggleView();
    play(true);
  };
  function toggleLandmarks() {
    const hide = !el("bearing").hidden;
    el("radarButton").hidden = el("bearing").hidden = hide;
    el("landmarks").textContent = (hide ? "Show" : "Hide") + " minimap and location";
  }
  el("landmarks").onclick = () => {
    toggleLandmarks();
    resume();
  };
  el("reset").onclick = () => go(stops[0]);
  el("map").onclick = el("radarButton").onclick = map;
  el("help").onclick = () => {
    el("viewMode").textContent = walker.closeView ? "Move camera back" : "Move camera closer";
    show("instructions", "Controls");
  };
  panel.querySelector("button")!.onclick = () => panel.close();
  panel.onclick = (event) => {
    if (event.target !== panel) return;
    const rect = panel.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      panel.close();
  };
  el("full").hidden = !document.fullscreenEnabled;
  el("full").onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  };
  el("walk").onclick = () => {
    play(true);
    hint(
      matchMedia("(pointer:coarse)").matches
        ? "Move on the left · Look on the right"
        : "WASD to move · Shift to run · Drag to look",
    );
  };
  el("resume").onclick = resume;
  el("photo").onclick = () => {
    capture = true;
  };
  el("home").onclick = menu;
  el("jump").onpointerdown = (e) => {
    e.preventDefault();
    walker.jump();
  };
  canvas.addEventListener("pointerdown", () => {
    if (!playing) play(true);
  });
  window.addEventListener(
    "keydown",
    (event) => {
      if (canvas.inert || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const code = event.code;
      if (panel.open) {
        if (event.target instanceof HTMLInputElement) return;
        if (code === "KeyM" && !el("destinations").hidden) panel.close();
        if (code.startsWith("Key") || code.startsWith("Arrow")) event.preventDefault();
        return;
      }
      if (code === "KeyR") {
        event.preventDefault();
        go(stops[0]);
      } else if (code === "Escape") menu();
      else if (code === "KeyH" && playing) toggleLandmarks();
      else if (code === "KeyM") map();
      else if (code === "KeyP") el("photo").click();
      else if (
        !playing &&
        (/^Key[WASDIVJKL]$|^Arrow/.test(code) || (code === "Space" && event.target === body))
      )
        play(true);
    },
    true,
  );
  const building = createBuildingLabel(walker);
  const direction = el("direction"),
    nearby = el("nearby");
  function write(node: HTMLElement, text: string) {
    if (node.textContent !== text) node.textContent = text;
  }
  function update(dt: number, now: number) {
    if (panel.open) return;
    walker.update(dt);
    if (playing) guide.update();
    // H clears the walking view, so it hides this name with the map and place.
    building.update(playing && !el("bearing").hidden, guide.place, now);
    const { x, z } = walker.position;
    if (playing && now - lastMap > 65) {
      if (!el("radarButton").hidden) draw.radar();
      lastMap = now;
      const sector = Math.round((-walker.yaw * 4) / Math.PI);
      write(direction, ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][((sector % 8) + 8) % 8]);
      if (!el("bearing").hidden) write(nearby, placeName(x, z));
    }
  }
  return { panel, update, afterRender };
}
