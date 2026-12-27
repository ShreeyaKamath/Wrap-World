import * as T from "./vendor/three-r180/three.module.min.js";

// Built below the playable surface. Each world gets a different composition
// without giving the scenery raycast targets or puzzle entities.
export function chapterWorld(chapter, width, depth, parent, mesh) {
  const landscape = new T.Group();
  landscape.name = `Chapter scenery ${chapter}`;
  parent.add(landscape);
  const cx = (width - 1) / 2, cz = (depth - 1) / 2;
  const stone = new T.DodecahedronGeometry(1, 0);
  const cube = new T.BoxGeometry(1, 1, 1);
  const crystal = new T.OctahedronGeometry(1);
  const arch = new T.TorusGeometry(1, .085, 7, 30, Math.PI);
  const orbit = new T.TorusGeometry(1, .025, 6, 40);
  const disk = new T.CylinderGeometry(1, .77, 1, 22);
  const leaf = new T.SphereGeometry(1, 9, 7);
  const allocated = [stone, cube, crystal, arch, orbit, disk, leaf];
  const used = new Set();
  function add(shape, color, x, y, z, sx, sy, sz, rx = 0, ry = 0) {
    const object = mesh(landscape, shape, color, x, y, z, sx, sy, sz);
    object.rotation.set(rx, ry, 0);
    used.add(shape);
    return object;
  }
  const flank = (side, amount = .45) => side < 0 ? -amount : width - 1 + amount;
  const rock = (color, x, y, z, sx = .8, sy = .46, sz = .65) => add(stone,color,x,y,z,sx,sy,sz);
  const column = (color, x, z, h = .7) => add(cube,color,x,-.47-h/2,z,.23,h,.29);
  const ring = (color, x, y, z, radius = 1) => add(orbit,color,x,y,z,radius,radius,radius,Math.PI / 2);
  const silver = 0x566588, violet = 0x716396, gold = 0x9c7957, ice = 0x6c96ae;
  const baseColor = [silver, violet, gold, ice, 0x467d77, 0x785465, 0x555489, 0x647f69, 0x698aa5, 0x795683][chapter - 1] ?? silver;
  const rimColor = [0xaea292,0xb79bc3,0xceaa70,0xa9bacb,0x85a79c,
    0x977483,0x9b9ccb,0xa0aa80,0xabafd0,0xdbb481][chapter - 1] ?? 0xaea292;
  rock(baseColor, cx, -1.36, cz, width * .56, .56, depth * .56);
  add(disk, baseColor, cx,-.91,cz,width*.53,.47,depth*.53,0,Math.PI/22);
  add(disk, rimColor, cx,-.675,cz,width*.531,.055,depth*.531,0,Math.PI/22);
  switch (chapter) {
    case 1:
      for (const side of [-1,1]) for (let i = 0; i < 3; i++) {
        const z = (i + .5) * (depth - 1) / 3, x = flank(side,.31);
        column(silver,x,z,.72);
        add(cube,rimColor,x,-1.22,z,.35,.10,.40);
        add(cube,rimColor,x,-.55,z,.34,.12,.39);
      }
      rock(0x506488,cx,-1.65,depth-.4,width*.24,.54,.71);
      break;
    case 2:
      for (const side of [-1,1]) {
        add(arch, violet,flank(side,.3),-1.33,cz,1.2,.64,.9,0,side*.65);
        add(arch,0xa992bf,flank(side,.55),-1.4,cz+.34,1.04,.58,.81,0,side*.87);
      }
      break;
    case 3:
      ring(gold,cx,-1.04,cz,Math.min(width,depth)*.61);
      ring(0xdbab69,cx,-1.47,cz,Math.min(width,depth)*.72);
      for (const side of [-1,1]) add(disk,gold,flank(side,.41),-1.0,cz,.54,.32,.54);
      break;
    case 4:
      for (let i = 0; i < 7; i++) {
        const scale = .52 + (i % 3) * .21;
        add(crystal,i % 2 ? ice : 0x91bed4,flank(i%2 ? 1 : -1,.38),-1.23,
          i*(depth-1)/6,.24,scale,.26,.16,i*.2);
      }
      break;
    case 5:
      for (const side of [-1,1]) {
        for (let i=0;i<4;i++) column(baseColor,flank(side,.49),i*(depth-1)/3,.7);
        add(cube,0x79a99b,flank(side,.49),-.86,cz,.18,.1,depth+.3);
      }
      break;
    case 6:
      add(disk,0x413344,cx,-1.41,cz,Math.min(width,depth)*.55,.28,Math.min(width,depth)*.58);
      ring(0xbd6b82,cx,-1.21,cz,Math.min(width,depth)*.65);
      for (const side of [-1,1]) add(crystal,0x9b5763,flank(side,.33),-1.03,cz,.42,.69,.34,.35);
      break;
    case 7:
      for (const side of [-1,1]) {
        add(arch,0x878dcc,flank(side,.38),-1.46,cz,.98,.79,.98,0,Math.PI/2);
        add(orbit,0x849fd1,flank(side,.6),-1.31,cz,.63,.62,.54,0,Math.PI/2);
      }
      break;
    case 8:
      for (let i=0;i<7;i++) {
        const x = flank(i % 2 ? -1 : 1,.42), z = i*(depth-1)/6;
        add(leaf,i%3 ? 0x739b74 : 0x95baa2,x,-.76,z,.3,.44,.26,.35,i);
      }
      for (let i=0;i<3;i++) {
        add(cube,0x79a7c1,flank(1,.28 + i * .07),-1.22-i*.12,cz+(i-1)*.16,.09,1.14,.14,.12);
      }
      break;
    case 9:
      for (const side of [-1,1]) {
        add(crystal,0x7cabc4,flank(side,.34),-1.06,cz,.31,.6,.31,0,side*Math.PI/4);
        add(disk,0x7596af,flank(side,.42),-1.27,cz,.66,.065,.71);
        ring(0xb2bad1,flank(side,.42),-1.21,cz,.71);
      }
      break;
    case 10:
      add(crystal,0xae84cd,cx,-1.6,cz,.61,1.01,.62,.36,.54);
      ring(0xb38ac8,cx,-1.51,cz,Math.min(width,depth)*.71);
      ring(rimColor,cx,-1.72,cz,Math.min(width,depth)*.65);
      for (let i=0;i<6;i++) {
        const angle = i*Math.PI/3;
        add(crystal,0x9e7bba,cx+Math.cos(angle)*width*.59,-1.11,cz+Math.sin(angle)*depth*.62,.37,.50,.37,.4,i);
      }
      break;
  }
  for (const shape of allocated) if (!used.has(shape)) shape.dispose();
  return landscape;
}
