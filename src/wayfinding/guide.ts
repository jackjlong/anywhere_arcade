import type { Walker } from "../walk.ts";
import { bearing, destination, type Destination, type Place } from "./destination.ts";

export function createGuide(walker: Walker, beginWalk: () => void) {
  const el = (id: string) => document.getElementById(id)!;
  const label = el("mapLabel");
  const pin = el("pinDestination");
  const guide = el("destinationGuide");
  const arrow = el("destinationArrow");
  const name = el("destinationName");
  const meters = el("destinationMeters");

  // Browsing other places should never redirect a walk.
  let preview: Destination | undefined;
  let active: Destination | undefined;
  let timer = 0;
  let lastAngle: number | undefined;

  function select(place: Place | undefined, nearby: string) {
    preview = place && destination(place, walker.position);
    pin.hidden = !preview;
    if (preview) {
      const range = Math.round(bearing(walker.position, preview, walker.yaw).distance);
      const suffix = preview.target === "approach" ? "away" : "to " + preview.target;
      label.textContent = preview.name + " · " + range + " m " + suffix;
    } else if (place) label.textContent = place.name + " · Outside walking area";
    else label.textContent = active ? "Walking to " + active.name : "You are near " + nearby;
  }

  function clear() {
    window.clearTimeout(timer);
    active = undefined;
    guide.hidden = true;
    name.textContent = meters.textContent = "";
    delete guide.dataset.state;
  }

  function update() {
    if (!active) return;
    const { distance, relative, arrived } = bearing(walker.position, active, walker.yaw);
    if (arrived) {
      guide.dataset.state = "arrived";
      name.textContent = "Arrived · " + active.name;
      meters.textContent = "";
      active = undefined;
      timer = window.setTimeout(clear, 3000);
      return;
    }
    if (relative !== lastAngle) {
      arrow.style.transform = "rotate(" + relative + "rad)";
      lastAngle = relative;
    }
    const text = Math.round(distance) + " m";
    if (meters.textContent !== text) meters.textContent = text;
  }

  pin.onclick = () => {
    if (!preview) return;
    clear();
    active = preview;
    name.textContent = active.name;
    guide.dataset.state = "walking";
    guide.hidden = false;
    update();
    beginWalk();
  };
  // WebKit may skip buttons in the Tab order. Only confirm a valid preview.
  el("lookup").onkeydown = (event) => {
    if (event.key !== "Enter" || event.isComposing || event.repeat || !preview) return;
    event.preventDefault();
    pin.click();
  };
  el("clearDestination").onclick = () => {
    clear();
    el("view").focus();
  };

  // Mark the selected location on the plan. Clamp distant destinations
  // to the radar rim and keep the center clear for the white player arrow.
  function mark(ctx: CanvasRenderingContext2D, small: boolean, cx: number, cy: number, scale: number) {
    const target = small ? active : (preview ?? active);
    if (!target) return;
    const { distance, northUp } = bearing(walker.position, target, walker.yaw);
    const radius = distance * scale;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(northUp);
    // Leave the north label legible and separate nearby dots from the student.
    const rim = Math.abs(northUp) < 0.3 ? 70 : 92;
    ctx.translate(0, small ? -Math.max(32, Math.min(rim, radius)) : -radius);
    ctx.fillStyle = "#ffd36b";
    ctx.strokeStyle = "#322708";
    ctx.lineJoin = "round";
    ctx.lineWidth = small ? 4 : 3;
    ctx.beginPath();
    if (small && radius > rim) {
      ctx.moveTo(0, -16);
      ctx.lineTo(13, 7);
      ctx.lineTo(0, 2);
      ctx.lineTo(-13, 7);
      ctx.closePath();
    } else ctx.arc(0, 0, small ? 10 : 12, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  return { select, clear, update, mark };
}
