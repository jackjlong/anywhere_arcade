export function postcard(view: HTMLCanvasElement, place: string) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  const aspect = view.width / view.height;
  const w = (canvas.width = Math.min(1920, Math.max(960, view.width)));
  const h = (canvas.height = Math.round(w / aspect));
  ctx.drawImage(view, 0, 0, w, h);
  const unit = Math.min(w, h * 1.65) / 100;
  const grad = ctx.createLinearGradient(0, h - 28 * unit, 0, h);
  grad.addColorStop(0, "#07192500");
  grad.addColorStop(1, "#071319fa");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.translate(unit * 4, h - unit * 3);
  ctx.scale(unit, unit);
  ctx.fillStyle = "#ffd36b";
  ctx.font = "bold 1.65px system-ui";
  ctx.fillText("COLORADO   /   CU BOULDER", 0, -10, 90);
  ctx.fillStyle = "white";
  ctx.font = "6px Georgia";
  ctx.save();
  const scale = Math.min(1, 90 / ctx.measureText(place).width);
  ctx.scale(scale, scale);
  ctx.fillText(place, 0, -3.8 / scale);
  ctx.restore();
  ctx.font = "500 1.65px system-ui";
  ctx.fillText("CU Boulder Sim   /   Created by Jack Long", 0, 0);
  return canvas.toDataURL("image/png");
}
