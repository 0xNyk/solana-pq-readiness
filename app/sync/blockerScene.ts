import {
  WebGLRenderer,
  Scene,
  OrthographicCamera,
  IcosahedronGeometry,
  SphereGeometry,
  Mesh,
  Vector3,
  MeshStandardMaterial,
  Group,
  AmbientLight,
  DirectionalLight,
  Line,
  BufferGeometry,
  LineBasicMaterial,
  EllipseCurve,
  QuadraticBezierCurve3,
  EdgesGeometry,
  LineSegments,
} from "three";
import type { Point } from "./BlockerMap";

// Project the HTML hit targets with the meshes, so pointer, keyboard and touch
// always pick the same node. Render only on changes, never an idle frame loop.
export function mount(
  canvas: HTMLCanvasElement,
  points: Point[],
  buttons: HTMLElement[],
) {
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
  camera.position.z = 500;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const group = new Group();
  scene.add(group);
  const lamp = new DirectionalLight(0xffffff, 3.8);
  lamp.position.set(-2, 3, 4);
  scene.add(lamp, new AmbientLight(0xd0e5ff, 1.35));
  const palette = [0x64e7d0, 0xb4a1ff, 0x68bdff];
  const materials = palette.map(
    (color) =>
      new MeshStandardMaterial({
        color,
        roughness: 0.36,
        metalness: 0.18,
        flatShading: true,
      }),
  );
  const shapes = [
    new IcosahedronGeometry(20, 0),
    new IcosahedronGeometry(8, 0),
    new SphereGeometry(4.5, 12, 10),
  ];
  const paths = palette.map(
    (color) =>
      new LineBasicMaterial({ color, transparent: true, opacity: 0.6 }),
  );
  const ring = new LineBasicMaterial({
    color: 0x708dbb,
    transparent: true,
    opacity: 0.26,
  });
  const positions = points.map((p) => new Vector3(p.x, p.y, p.z));
  const geometries: BufferGeometry[] = [...shapes];
  for (const radius of [34, 88, 157]) {
    const geom = new BufferGeometry().setFromPoints(
      new EllipseCurve(
        0,
        0,
        radius,
        radius,
        0,
        Math.PI * 2,
        false,
        0,
      ).getPoints(128),
    );
    geometries.push(geom);
    group.add(new Line(geom, ring));
  }
  points.forEach(({ level, parent }, i) => {
    const pos = positions[i];
    const mesh = new Mesh(shapes[level], materials[level]);
    mesh.position.copy(pos);
    mesh.rotation.set(0.25, i * 0.62, 0.32);
    group.add(mesh);
    if (!i) {
      const shell = new EdgesGeometry(shapes[0]);
      geometries.push(shell);
      const frame = new LineSegments(shell, paths[0]);
      frame.scale.setScalar(1.34);
      group.add(frame);
      return;
    }
    const origin = positions[parent];
    const midpoint = origin.clone().lerp(pos, 0.5);
    midpoint.z += level === 1 ? 25 : 10;
    const geom = new BufferGeometry().setFromPoints(
      new QuadraticBezierCurve3(origin, midpoint, pos).getPoints(24),
    );
    geometries.push(geom);
    group.add(new Line(geom, paths[level]));
  });
  const projected = new Vector3();
  let frame = 0;
  function draw() {
    frame = 0;
    renderer.render(scene, camera);
    positions.forEach((v, i) => {
      projected.copy(v).applyMatrix4(group.matrixWorld).project(camera);
      const target = buttons[i];
      target.style.left = (projected.x + 1) * 50 + "%";
      target.style.top = (1 - projected.y) * 50 + "%";
    });
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    const scale = 382 / Math.min(w, h);
    camera.left = (-w * scale) / 2;
    camera.right = -camera.left;
    camera.top = (h * scale) / 2;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (frame) cancelAnimationFrame(frame);
    draw();
  }
  function rotate(x: number, y: number) {
    group.rotation.z += x;
    group.rotation.x = Math.max(-0.84, Math.min(0.84, group.rotation.x + y));
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function reset() {
    group.rotation.set(0.32, 0, 0);
    if (!frame) frame = requestAnimationFrame(draw);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  group.rotation.set(0.32, 0, 0);
  resize();
  return {
    rotate,
    reset,
    dispose() {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
      for (const obj of [...geometries, ...materials, ...paths, ring])
        obj.dispose();
      renderer.dispose();
    },
  };
}
