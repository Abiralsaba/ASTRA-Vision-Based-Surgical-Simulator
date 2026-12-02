#!/usr/bin/env node
/**
 * ASTRA Procedural GLB Medical Asset Generator
 * Generates 100% original, zero-restriction binary glTF 2.0 (.glb) meshes for
 * surgical instruments and anatomical assemblies using Three.js BufferGeometries.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');
const outDirs = [
  path.join(rootDir, 'medical-assets', 'models'),
  path.join(rootDir, 'frontend', 'public', 'models'),
];
for (const d of outDirs) fs.mkdirSync(d, { recursive: true });

function pad4(buf, byte = 0) {
  const rem = buf.length % 4;
  if (rem === 0) return buf;
  return Buffer.concat([buf, Buffer.alloc(4 - rem, byte)]);
}

/**
 * Exports an array of { name, geometry, color, metalness, roughness } into a valid glTF 2.0 .glb buffer.
 */
function buildGlb(parts) {
  const binChunks = [];
  let byteOffset = 0;
  const bufferViews = [];
  const accessors = [];
  const materials = [];
  const meshes = [];
  const nodes = [];

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const geom = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    geom.computeVertexNormals();
    const posAttr = geom.getAttribute('position');
    const normAttr = geom.getAttribute('normal');

    const posArr = new Float32Array(posAttr.array);
    const normArr = new Float32Array(normAttr.array);

    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (let k = 0; k < posArr.length; k += 3) {
      for (let a = 0; a < 3; a++) {
        if (posArr[k + a] < min[a]) min[a] = posArr[k + a];
        if (posArr[k + a] > max[a]) max[a] = posArr[k + a];
      }
    }

    const posBuf = pad4(Buffer.from(posArr.buffer, posArr.byteOffset, posArr.byteLength));
    const posViewIdx = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset, byteLength: posArr.byteLength, target: 34962 });
    byteOffset += posBuf.length;
    binChunks.push(posBuf);

    const normBuf = pad4(Buffer.from(normArr.buffer, normArr.byteOffset, normArr.byteLength));
    const normViewIdx = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset, byteLength: normArr.byteLength, target: 34962 });
    byteOffset += normBuf.length;
    binChunks.push(normBuf);

    const posAccIdx = accessors.length;
    accessors.push({
      bufferView: posViewIdx,
      componentType: 5126,
      count: posAttr.count,
      type: 'VEC3',
      min,
      max,
    });

    const normAccIdx = accessors.length;
    accessors.push({
      bufferView: normViewIdx,
      componentType: 5126,
      count: normAttr.count,
      type: 'VEC3',
    });

    const c = new THREE.Color(part.color);
    const matIdx = materials.length;
    materials.push({
      name: `${part.name}_mat`,
      pbrMetallicRoughness: {
        baseColorFactor: [c.r, c.g, c.b, part.opacity ?? 1.0],
        metallicFactor: part.metalness ?? 0.85,
        roughnessFactor: part.roughness ?? 0.22,
      },
      alphaMode: (part.opacity ?? 1.0) < 1 ? 'BLEND' : 'OPAQUE',
    });

    const meshIdx = meshes.length;
    meshes.push({
      name: part.name,
      primitives: [
        {
          attributes: { POSITION: posAccIdx, NORMAL: normAccIdx },
          material: matIdx,
        },
      ],
    });
    nodes.push({ name: part.name, mesh: meshIdx });
  }

  const binBody = pad4(Buffer.concat(binChunks));
  const gltf = {
    asset: { version: '2.0', generator: 'ASTRA Medical Asset Generator 1.0' },
    scene: 0,
    scenes: [{ name: 'ASTRA_Asset', nodes: nodes.map((_, idx) => idx) }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: binBody.length }],
  };

  const jsonBody = pad4(Buffer.from(JSON.stringify(gltf), 'utf8'), 0x20);
  const totalLen = 12 + 8 + jsonBody.length + 8 + binBody.length;

  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // 'glTF'
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBody.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // 'JSON'

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binBody.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // 'BIN\0'

  return Buffer.concat([header, jsonHeader, jsonBody, binHeader, binBody]);
}

function saveModel(filename, parts) {
  const buf = buildGlb(parts);
  for (const dir of outDirs) {
    fs.writeFileSync(path.join(dir, filename), buf);
  }
  console.log(`[ASTRA Assets] Generated ${filename} (${(buf.length / 1024).toFixed(1)} KB)`);
}

// 1. Adson Tissue Forceps
{
  const bladeL = new THREE.BoxGeometry(0.008, 0.004, 0.16);
  bladeL.translate(-0.007, 0, 0);
  bladeL.rotateY(0.06);
  const bladeR = new THREE.BoxGeometry(0.008, 0.004, 0.16);
  bladeR.translate(0.007, 0, 0);
  bladeR.rotateY(-0.06);
  const hinge = new THREE.CylinderGeometry(0.009, 0.009, 0.008, 16);
  hinge.translate(0, 0, 0.075);
  const gripL = new THREE.BoxGeometry(0.011, 0.006, 0.045);
  gripL.translate(-0.009, 0, 0.02);
  const gripR = new THREE.BoxGeometry(0.011, 0.006, 0.045);
  gripR.translate(0.009, 0, 0.02);
  saveModel('forceps.glb', [
    { name: 'blade_left', geometry: bladeL, color: '#CBD5E1', metalness: 0.92, roughness: 0.18 },
    { name: 'blade_right', geometry: bladeR, color: '#CBD5E1', metalness: 0.92, roughness: 0.18 },
    { name: 'hinge_cap', geometry: hinge, color: '#00E5FF', metalness: 0.5, roughness: 0.35 },
    { name: 'grip_left', geometry: gripL, color: '#334155', metalness: 0.65, roughness: 0.4 },
    { name: 'grip_right', geometry: gripR, color: '#334155', metalness: 0.65, roughness: 0.4 },
  ]);
}

// 2. No. 15 Surgical Scalpel
{
  const handle = new THREE.BoxGeometry(0.012, 0.005, 0.13);
  handle.translate(0, 0, 0.025);
  const collar = new THREE.CylinderGeometry(0.006, 0.007, 0.022, 16);
  collar.rotateX(Math.PI / 2);
  collar.translate(0, 0, -0.045);
  const blade = new THREE.ConeGeometry(0.007, 0.042, 4);
  blade.scale(0.35, 1, 1);
  blade.rotateX(-Math.PI / 2);
  blade.translate(0, 0, -0.072);
  saveModel('scalpel.glb', [
    { name: 'scalpel_handle', geometry: handle, color: '#94A3B8', metalness: 0.9, roughness: 0.2 },
    { name: 'scalpel_collar', geometry: collar, color: '#10B981', metalness: 0.45, roughness: 0.35 },
    { name: 'scalpel_blade', geometry: blade, color: '#F8FAFC', metalness: 0.98, roughness: 0.08 },
  ]);
}

// 3. Metzenbaum Scissors
{
  const shaftL = new THREE.CylinderGeometry(0.003, 0.003, 0.15, 12);
  shaftL.rotateX(Math.PI / 2);
  shaftL.rotateY(0.07);
  shaftL.translate(-0.005, 0, 0);
  const shaftR = new THREE.CylinderGeometry(0.003, 0.003, 0.15, 12);
  shaftR.rotateX(Math.PI / 2);
  shaftR.rotateY(-0.07);
  shaftR.translate(0.005, 0, 0);
  const ringL = new THREE.TorusGeometry(0.014, 0.003, 12, 24);
  ringL.rotateX(Math.PI / 2);
  ringL.translate(-0.017, 0, 0.078);
  const ringR = new THREE.TorusGeometry(0.014, 0.003, 12, 24);
  ringR.rotateX(Math.PI / 2);
  ringR.translate(0.017, 0, 0.078);
  saveModel('scissors.glb', [
    { name: 'scissor_left', geometry: shaftL, color: '#E2E8F0', metalness: 0.94, roughness: 0.14 },
    { name: 'scissor_right', geometry: shaftR, color: '#E2E8F0', metalness: 0.94, roughness: 0.14 },
    { name: 'ring_left', geometry: ringL, color: '#38BDF8', metalness: 0.7, roughness: 0.28 },
    { name: 'ring_right', geometry: ringR, color: '#38BDF8', metalness: 0.7, roughness: 0.28 },
  ]);
}

// 4. Mayo-Hegar Needle Driver
{
  const body = new THREE.CylinderGeometry(0.0048, 0.0055, 0.14, 16);
  body.rotateX(Math.PI / 2);
  body.translate(0, 0, 0.01);
  const jawTip = new THREE.BoxGeometry(0.009, 0.006, 0.032);
  jawTip.translate(0, 0, -0.07);
  const goldRingL = new THREE.TorusGeometry(0.013, 0.003, 12, 24);
  goldRingL.rotateX(Math.PI / 2);
  goldRingL.translate(-0.015, 0, 0.082);
  const goldRingR = new THREE.TorusGeometry(0.013, 0.003, 12, 24);
  goldRingR.rotateX(Math.PI / 2);
  goldRingR.translate(0.015, 0, 0.082);
  saveModel('needle_holder.glb', [
    { name: 'driver_shaft', geometry: body, color: '#CBD5E1', metalness: 0.92, roughness: 0.18 },
    { name: 'driver_jaw', geometry: jawTip, color: '#475569', metalness: 0.85, roughness: 0.28 },
    { name: 'driver_ring_l', geometry: goldRingL, color: '#A78BFA', metalness: 0.75, roughness: 0.22 },
    { name: 'driver_ring_r', geometry: goldRingR, color: '#A78BFA', metalness: 0.75, roughness: 0.22 },
  ]);
}

// 5. Stylized Anatomical Cardiac Assembly (Original Procedural Geometry)
{
  const leftVentricle = new THREE.SphereGeometry(0.14, 32, 24);
  leftVentricle.scale(0.88, 1.28, 0.82);
  leftVentricle.rotateZ(-0.22);
  leftVentricle.translate(0.04, -0.04, 0);

  const rightVentricle = new THREE.SphereGeometry(0.115, 28, 20);
  rightVentricle.scale(0.85, 1.12, 0.82);
  rightVentricle.translate(-0.075, -0.01, 0.025);

  const aortaCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.01, 0.08, 0.0),
    new THREE.Vector3(0.04, 0.21, 0.01),
    new THREE.Vector3(-0.02, 0.26, -0.02),
    new THREE.Vector3(-0.08, 0.18, -0.05),
    new THREE.Vector3(-0.07, -0.08, -0.08),
  ]);
  const aorta = new THREE.TubeGeometry(aortaCurve, 32, 0.032, 16, false);

  const svcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.11, 0.06, -0.01),
    new THREE.Vector3(-0.13, 0.19, -0.02),
    new THREE.Vector3(-0.14, 0.26, -0.02),
  ]);
  const svc = new THREE.TubeGeometry(svcCurve, 18, 0.024, 14, false);

  const paCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.03, 0.06, 0.05),
    new THREE.Vector3(0.04, 0.15, 0.07),
    new THREE.Vector3(0.13, 0.14, 0.03),
  ]);
  const pa = new THREE.TubeGeometry(paCurve, 20, 0.025, 14, false);

  saveModel('heart_assembly.glb', [
    { name: 'left_ventricle', geometry: leftVentricle, color: '#0EA5E9', metalness: 0.15, roughness: 0.22, opacity: 0.85 },
    { name: 'right_ventricle', geometry: rightVentricle, color: '#14B8A6', metalness: 0.15, roughness: 0.25, opacity: 0.82 },
    { name: 'aorta_arch', geometry: aorta, color: '#38BDF8', metalness: 0.2, roughness: 0.18, opacity: 0.9 },
    { name: 'superior_vena_cava', geometry: svc, color: '#0284C7', metalness: 0.2, roughness: 0.25, opacity: 0.88 },
    { name: 'pulmonary_trunk', geometry: pa, color: '#2DD4BF', metalness: 0.2, roughness: 0.22, opacity: 0.88 },
  ]);
}
