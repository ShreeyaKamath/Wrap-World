import * as T from "./vendor/three-r180/three.module.min.js";
import { chapterWorld } from "./chapter-world.js";

export function atlasScene(parent, mesh, chapters) {
  const colors = [0x84c2d7,0xba9ddf,0xdbad71,0xa7d6ed,0x91ccba,0xce8c99,0x919cdb,0xa7caa6,0xafd6ef,0xd4a6d9];
  const pebbles = new T.DodecahedronGeometry(1, 0), pearl = new T.IcosahedronGeometry(1, 0);
  const points = [], islands = [];
  for (const [i, chapter] of chapters.entries()) {
    const group = new T.Group();
    const x = i < 5 ? .8 + i * 2.2 : .8 + (9 - i) * 2.2, z = i < 5 ? .9 : 3.6;
    group.position.set(x,.04,z);
    parent.add(group);
    const land = mesh(group, pebbles, colors[i], 0,-.18,0,.85,.41,.66);
    land.userData.chapter = chapter.id;
    const landmark = chapterWorld(chapter.id, 1.45, 1.25, group, mesh);
    landmark.position.set(-.18,.22,-.22);
    landmark.scale.setScalar(.68);
    const star = mesh(group, pearl, colors[i], 0,.48,0,.15,.22,.15,true);
    star.userData.chapter = chapter.id;
    islands.push({ id: chapter.id, group, star, land, landmark });
    points.push(new T.Vector3(x,-.12,z));
  }
  const links = new T.Line(new T.BufferGeometry().setFromPoints(points),
    new T.LineDashedMaterial({ color: 0xbacbef, transparent: true, opacity: .63, dashSize: .12, gapSize: .08 }));
  links.computeLineDistances();
  parent.add(links);
  const ring = mesh(parent, new T.TorusGeometry(1,.026,7,32), 0xf5dd9c,0,.02,0,1,1,1,true);
  ring.rotation.x = -Math.PI / 2;
  return { islands, ring, targets: islands.flatMap(node => [node.star,node.land]) };
}

export function roomScene(parent, mesh) {
  const wood = 0x65516c, gold = 0xbd9868, silver = 0xbacde4, midnight = 0x313f67;
  const box = new T.BoxGeometry(), bowl = new T.CylinderGeometry(1, 1, 1, 28);
  const globe = new T.SphereGeometry(1, 14, 10), charm = new T.OctahedronGeometry(1);
  const targets = [];
  const block = (color,x,y,z,sx,sy,sz) => mesh(parent,box,color,x,y,z,sx,sy,sz);
  const bind = (object, action) => { object.userData.action = action; targets.push(object); return object; };
  block(wood, 3.3,-.19,2,7.35,.36,4.95);
  const wall = block(0x655c85,3.3,1.26,-.51,7.3,2.58,.23);
  for (const y of [.12,2.42]) block(0x9d807f,3.3,y,-.36,7.3,.12,.12);
  for (const x of [2.08,4.17]) block(0x857294,x,1.26,-.34,.09,2.28,.09);
  block(0x635b81,-.28,.74,.72,.2,1.52,2.53);
  const frame = mesh(parent,new T.TorusGeometry(.84,.105,10,42),gold,3.13,1.58,-.33);
  const glass = mesh(parent,bowl,midnight,3.13,1.58,-.37,.8,.058,.8,true);
  glass.rotation.x = Math.PI / 2;
  bind(glass,"window");
  for (let i=0;i<19;i++) {
    const x = ((i*31)%81)/60-.67, y=((i*71)%87)/64-.67;
    if (x*x+y*y<.50) mesh(parent,globe,0xd5e3f2,3.13+x,1.58+y,-.31,.028,.028,.022,true);
  }
  for (const x of [.36,1.69]) block(wood,x,.84,.1,.11,1.69,.77);
  for (const y of [.17,.66,1.14,1.61]) bind(block(gold,1.03,y,.1,1.38,.08,.77),"journal");
  for (let i=0;i<12;i++) {
    const row = i >= 6 ? 1 : 0;
    bind(block([0xb19ab3,0x7a9eba,0xce9a86][i%3],.5+(i%6)*.17,.36+row*.48,.25,.115,.31-(i%3)*.035,.22),"journal");
  }
  const telescope = new T.Group();
  telescope.position.set(4.74,1.04,.71);
  telescope.rotation.z = -.60;
  parent.add(telescope);
  bind(mesh(telescope,bowl,silver,0,0,0,.20,1.03,.20),"sky").rotation.z = Math.PI/2;
  bind(mesh(telescope,bowl,gold,.51,0,0,.26,.11,.26),"sky").rotation.z = Math.PI/2;
  block(wood,4.74,.43,.71,.12,.86,.13);
  block(wood,4.74,.067,.71,.61,.13,.52);
  const rug = block(0x746194,3.40,.007,2.68,3.48,.022,1.61);
  bind(mesh(parent,globe,0xaf98b0,1.25,.115,2.67,.68,.18,.49),"sleep");
  const lantern = bind(mesh(parent,globe,0xf6c17a,5.94,.56,1.23,.16,.27,.16,true),"lantern");
  block(gold,5.94,.268,1.23,.41,.1,.41);
  const light = new T.PointLight(0xffca8f, 3.2, 3.7, 2);
  light.position.copy(lantern.position); parent.add(light);
  const rewards = [];
  block(wood,5.98,.57,-.03,1.46,.13,.56);
  for (let i=0;i<10;i++) {
    const x=5.38+(i%5)*.25,z=i<5 ? .14 : -.08;
    const star=bind(mesh(parent,charm,[0xffd397,0xa9bcec,0xc89bdf][i%3],x,.79,z,.085,.18,.085,true),"stars");
    rewards.push(star);
  }
  const ornaments = new Map();
  for (const [i, key] of ["chart","moon","portal","paradox","banner","trophy"].entries()) {
    const form = i === 0 || i === 4 ? box : i === 1 ? globe :
      i === 2 || i === 3 ? new T.TorusGeometry(.24,.032,7,24) : charm;
    const size = i === 0 || i === 4 ? [.63,.55,.06] : i === 1 || i === 5 ? [.22,.23,.12] : [1,1,1];
    const ornament = mesh(parent, form, [silver,0xf2dcaa,0x92cad9,0xc5a1ec,0xb07e99,gold][i],
      5.9,1.86,-.29,...size);
    ornament.visible = false;
    ornaments.set(key, bind(ornament,"chart"));
  }
  return { wall, rug, frame, glass, light, lantern, rewards, ornaments, targets };
}

export function spiritWardrobe(parent, mesh) {
  const outfits = new Map();
  const brass = 0xe8c176, lavender = 0xba9cd7, cyan = 0x95cfda;
  const bead = new T.OctahedronGeometry(1), box = new T.BoxGeometry();
  const hoop = new T.TorusGeometry(1,.11,7,24), disc = new T.CylinderGeometry(1,1,1,16);
  const cone = new T.ConeGeometry(1,1,16);
  function outfit(key) {
    const group = new T.Group();
    parent.add(group);
    group.visible = false;
    outfits.set(key, group);
    return group;
  }
  for (const [key,color] of [["scarf",lavender],["challenge-scarf",0x7595d3],["collar",cyan],["ribbon",brass]]) {
    const group = outfit(key);
    mesh(group,hoop,color,.22,.44,0,.22,.16,.14).rotation.y = Math.PI / 2;
    mesh(group,bead,color,.31,.33,.12,.051,.085,.043);
  }
  const hat = outfit("hat");
  mesh(hat,disc,lavender,.05,.74,0,.20,.045,.16);
  mesh(hat,cone,lavender,.04,.87,0,.136,.28,.13).rotation.z = -.26;
  mesh(hat,bead,brass,.08,.92,.092,.029,.029,.025);
  for (const [key,color] of [["crown",brass],["mastery-crown",0xffdf94]]) {
    const group = outfit(key);
    mesh(group,disc,color,.075,.74,0,.129,.056,.116);
    for (const z of [-.075,0,.075]) mesh(group,bead,color,.085,.8,z,.034,z ? .063 : .092,.034);
  }
  const pack = outfit("backpack");
  mesh(pack,box,lavender,-.21,.54,0,.25,.12,.22);
  mesh(pack,bead,brass,-.22,.622,0,.065,.023,.055);
  const cape = outfit("cape");
  mesh(cape,box,lavender,-.25,.47,0,.41,.035,.32).rotation.z = .31;
  mesh(cape,bead,brass,-.06,.55,0,.049,.035,.04);
  const goggles = outfit("goggles");
  for (const z of [-.15,.15]) mesh(goggles,hoop,brass,.429,.351,z,.063,.057,.052);
  const comet = outfit("silver-comet");
  mesh(comet,bead,0xe5edfa,-.23,.74,.043,.092,.13,.082);
  mesh(comet,bead,cyan,-.35,.71,.043,.091,.032,.033);
  return outfits;
}
