import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
} from "three";

/**
 * The west entrance at hand distance. Ornament is drawn locally from CU's
 * norlin_inscription.jpg and Boulder County Arts' IMG_0652.jpg, with simplified
 * relief figures, frieze and marbling. Pack every detail in a single atlas.
 */
export function carvedEntrance() {
  const canvas = document.createElement("canvas");
  const size = (canvas.width = canvas.height = 1024);
  const ctx = canvas.getContext("2d")!;
  const uv: number[] = [],
    positions: number[] = [],
    indices: number[] = [];
  let state = 143;
  const random = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  function panel(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    u: number,
    v: number,
    sw: number,
    sh: number,
  ) {
    const start = positions.length / 3;
    for (const [a, b] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      positions.push(x, y + h * b, z + w * (a - 0.5));
      uv.push((u + a * sw) / size, 1 - (v + (1 - b) * sh) / size);
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }

  // Lintel and two shallow carved guardians. The finish extends past the
  // lettering to keep the natural stone striations visible between letters.
  ctx.fillStyle = "#d8c8ae";
  ctx.fillRect(0, 0, size, 352);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = random() < 0.5 ? "#fffbf317" : "#603e200a";
    ctx.fillRect(random() * size, random() * 300 - 80, random() * 4, 200 * random() + 47);
  }
  const relief = new Path2D(
    "M -12 -1 L 6 0 Q 15 6 10 23 L 12 32 L 5 48 Q 43 48 43 75 L 48 158 L 36 160 L 35 252 L 44 290 L 27 289 L 11 284 L -18 289 L -40 286 L -34 271 L -26 267 L -29 151 L -46 145 L -42 65 Q -40 48 -10 45 L -16 32 L -18 8 Z",
  );
  const lines = new Path2D(
    "M -22 60 L -21 107 L 8 112 L 10 95 L -10 87 L -12 67 M 26 66 L 27 119 L -9 119 L -10 135 L 28 135 L 32 158 M -6 151 L -6 213 L 19 222 L 19 143 M -8 18 L 7 19 M -8 32 L 3 34 M -35 176 L -17 163 L -24 243 M 4 58 L 4 80 L 26 84 M -14 258 L -4 244 L -8 278",
  );
  for (const sign of [-1, 1]) {
    ctx.save();
    ctx.translate(512 + sign * 405, 38);
    ctx.scale(-sign, 1);
    ctx.fillStyle = "#a99781";
    ctx.translate(1, 3);
    ctx.fill(relief);
    ctx.translate(-2, -4);
    ctx.fillStyle = "#ebe0c9";
    ctx.fill(relief);
    ctx.translate(1, 1);
    ctx.fillStyle = "#d8c7ad";
    ctx.fill(relief);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#b5a28a";
    ctx.stroke(lines);
    ctx.translate(0, 2);
    ctx.strokeStyle = "#eadcc8";
    ctx.stroke(lines);
    ctx.restore();
  }
  const inscription = ["ENTER HERE THE", "TIMELESS FELLOWSHIP", "OF THE HUMAN SPIRIT"];
  ctx.font = "40px Arial, sans-serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  inscription.forEach((row, i) => {
    for (let j = 0; j < row.length; j++) {
      const x = 512 + 31.8 * (j - (row.length - 1) / 2);
      // Scale the glyph explicitly. WebKit can omit a wide character when
      // fillText receives a maxWidth smaller than its natural advance.
      ctx.save();
      ctx.translate(x, 0);
      ctx.scale(Math.min(1, 29 / Math.max(1, ctx.measureText(row[j]).width)), 1);
      ctx.fillStyle = "#f7ecd4";
      ctx.fillText(row[j], 0, 103 + i * 51);
      ctx.fillStyle = "#564a3b";
      ctx.fillText(row[j], 0, 100 + i * 51);
      ctx.restore();
    }
  });
  for (let i = 0; i < 77; i++) {
    const x = 12.98 * i + 13;
    ctx.beginPath();
    ctx.ellipse(x, 14, 5.9, 8, 0, 0, Math.PI * 2);
    ctx.strokeStyle = "#b59d7a";
    ctx.stroke();
  }
  panel(-27.366, 5.03, 0, 3, 1.06, 6, 6, 1012, 329);

  // The transom has fine pale veins against polished charcoal. Follow the
  // dominant vertical grain with short crossing mineral seams.
  const shade = ctx.createLinearGradient(0, 360, 0, 814);
  shade.addColorStop(0, "#161617");
  shade.addColorStop(0.39, "#444247");
  shade.addColorStop(1, "#25272c");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 360, 720, 455);
  ctx.save();
  ctx.clip(new Path2D("M 0 360 H 720 V 813 H 0 Z"));
  for (let i = 0; i < 127; i++) {
    let x = random() * 720,
      y = 360;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const tilt = random() * 0.26 - 0.13;
    for (let j = 0; j < 90; j++) {
      x += tilt * 6 + (random() - 0.5) * 9;
      y += random() * 10;
      ctx.lineTo(x, y);
    }
    ctx.lineWidth = random() ** 4 * 4 + 0.5;
    ctx.strokeStyle = i % 6 === 0 ? "#e2c8a398" : "#bca07843";
    ctx.stroke();
  }
  ctx.restore();
  panel(-27.15, 3.81, 0, 1.875, 1.21, 6, 367, 708, 438);

  // Greek-key band across the wall above the lower windows.
  ctx.fillStyle = "#c59979";
  ctx.fillRect(0, 840, 1024, 180);
  const motif = new Path2D();
  for (let i = 0; i < 4; i++) {
    const x = i * 256;
    motif.moveTo(x, 990);
    for (const [u, v] of [
      [92, 990],
      [92, 917],
      [54, 917],
      [54, 953],
      [19, 953],
      [19, 877],
      [132, 877],
      [132, 990],
      [236, 990],
      [236, 917],
      [203, 917],
      [203, 953],
      [168, 953],
      [168, 877],
      [256, 877],
    ])
      motif.lineTo(x + u, v);
  }
  ctx.lineWidth = 13;
  ctx.strokeStyle = "#e8c4a5";
  ctx.stroke(motif);
  ctx.save();
  ctx.translate(0, -3);
  ctx.strokeStyle = "#986c50";
  ctx.stroke(motif);
  ctx.restore();
  for (const side of [-1, 1])
    for (let i = 0; i < 8; i++)
      panel(-27.061, 5.74, side * (1.52 + (i + 0.5) * 1.562), 1.562, 0.268, 0, 847, 1024, 164);

  // Circular door decals and window meeting plates.
  ctx.fillStyle = "#1b2021";
  ctx.fillRect(744, 612, 260, 156);
  ctx.fillStyle = "#cabb45";
  ctx.beginPath();
  ctx.arc(875, 495, 106, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#4d4324";
  ctx.fillRect(786, 475, 178, 35);
  ctx.fillStyle = "#e6d976";
  ctx.font = "bold 25px Arial, sans-serif";
  ctx.fillText("CAUTION", 875, 494);
  for (const sign of [-1, 1]) panel(-27.195, 2.625, sign * 0.47, 0.181, 0.181, 757, 377, 236, 236);
  for (const offset of [0, 2]) {
    ctx.beginPath();
    ctx.moveTo(778, 625 + offset);
    ctx.lineTo(970, 750 + offset);
    ctx.moveTo(778, 750 + offset);
    ctx.lineTo(970, 625 + offset);
    ctx.strokeStyle = offset === 0 ? "#141718" : "#626565";
    ctx.stroke();
  }
  for (const z of [-12.8, -9.1, -3.4, 0, 3.4, 9.1, 12.8])
    for (let i = -1; i <= 1; i++)
      for (let j = 1; j <= 9; j++)
        panel(-27.15, 6.16 + j * 0.557 - 0.043, z + i * 0.36, 0.096, 0.093, 780, 627, 190, 117);

  const data = ctx.getImageData(0, 0, size, size);
  // The next numbers of random(), written out because a call per pixel is slow here.
  let s = state;
  for (let i = 0; i < data.data.length; i += 4) {
    s = (Math.imul(1664525, s) + 1013904223) | 0;
    const d = ((s >>> 0) / 4294967296 - 0.5) * 17;
    for (let c = i; c < i + 3; c++) data.data[c] += d;
  }
  ctx.putImageData(data, 0, 0);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new Mesh(
    geometry,
    new MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.005, roughness: 0.82, alphaTest: 0.45 }),
  );
  mesh.name = "norlin-carved-portal";
  mesh.receiveShadow = true;
  return mesh;
}
