import { useMemo } from 'react';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { FulcrumPoseResult, PegTransferState, TrainingMode } from '@astra/simulation-engine';

interface Props {
  state: PegTransferState;
  leftPose: FulcrumPoseResult;
  rightPose: FulcrumPoseResult;
  leftFrozen: boolean;
  rightFrozen: boolean;
  mode: TrainingMode;
}

/**
 * Renders an articulated laparoscopic Maryland grasper shaft strictly anchored through
 * its fixed abdominal trocar pivot to the distal jaws.
 */
function LaparoscopicGrasper3D({
  pose,
  frozen,
  accent,
}: {
  pose: FulcrumPoseResult;
  frozen: boolean;
  accent: string;
}) {
  const { midPoint, quaternion, shaftLength } = useMemo(() => {
    const start = new THREE.Vector3(pose.handleEnd.x, pose.handleEnd.y, pose.handleEnd.z);
    const end = new THREE.Vector3(pose.shaftTip.x, pose.shaftTip.y, pose.shaftTip.z);
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = Math.max(dir.length(), 0.01);
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, -1, 0),
      dir.clone().normalize()
    );
    return { midPoint: mid, quaternion: quat, shaftLength: len };
  }, [pose.handleEnd.x, pose.handleEnd.y, pose.handleEnd.z, pose.shaftTip.x, pose.shaftTip.y, pose.shaftTip.z]);

  const jawQuaternion = useMemo(() => {
    const tip = new THREE.Vector3(pose.shaftTip.x, pose.shaftTip.y, pose.shaftTip.z);
    const contact = new THREE.Vector3(pose.graspContact.x, pose.graspContact.y, pose.graspContact.z);
    const dir = new THREE.Vector3().subVectors(contact, tip).normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  }, [pose.shaftTip.x, pose.shaftTip.y, pose.shaftTip.z, pose.graspContact.x, pose.graspContact.y, pose.graspContact.z]);

  const jawSpread = 0.08 + pose.joints.jawOpen * 0.45;

  return (
    <group>
      {/* Fixed Abdominal Trocar Port Collar */}
      <mesh position={[pose.trocarPivot.x, pose.trocarPivot.y, pose.trocarPivot.z]}>
        <torusGeometry args={[0.022, 0.006, 12, 24]} />
        <meshStandardMaterial
          color={frozen ? '#EF4444' : accent}
          emissive={frozen ? '#EF4444' : accent}
          emissiveIntensity={0.45}
          metalness={0.6}
          roughness={0.3}
        />
      </mesh>

      {/* Rigid Laparoscopic Instrument Shaft */}
      <mesh position={midPoint} quaternion={quaternion} castShadow>
        <cylinderGeometry args={[0.0045, 0.0055, shaftLength, 14]} />
        <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.22} />
      </mesh>

      {/* Distal Metallic Clevis & Articulated Maryland Jaws */}
      <group position={[pose.shaftTip.x, pose.shaftTip.y, pose.shaftTip.z]} quaternion={jawQuaternion}>
        <mesh>
          <cylinderGeometry args={[0.0065, 0.0065, 0.014, 14]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.16} />
        </mesh>
        <mesh position={[-0.0035, -0.016, 0]} rotation={[0, 0, -jawSpread]}>
          <boxGeometry args={[0.004, 0.028, 0.006]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.95} roughness={0.12} />
        </mesh>
        <mesh position={[0.0035, -0.016, 0]} rotation={[0, 0, jawSpread]}>
          <boxGeometry args={[0.004, 0.028, 0.006]} />
          <meshStandardMaterial color="#f8fafc" metalness={0.95} roughness={0.12} />
        </mesh>
      </group>

      {/* Grasp Contact Target Micro-Sphere */}
      <mesh position={[pose.graspContact.x, pose.graspContact.y, pose.graspContact.z]}>
        <sphereGeometry args={[0.0045, 10, 10]} />
        <meshBasicMaterial
          color={frozen ? '#EF4444' : pose.joints.jawOpen <= 0.28 ? '#10B981' : accent}
        />
      </mesh>
    </group>
  );
}

/**
 * Module 2: Laparoscopic Peg Transfer 3D Scene
 */
export function PegTransferScene3D({
  state,
  leftPose,
  rightPose,
  leftFrozen,
  rightFrozen,
  mode,
}: Props) {
  return (
    <group>
      {/* FLS-Inspired Peg Transfer Trainer Baseboard */}
      <mesh position={[0, 0, 0]} receiveShadow>
        <boxGeometry args={[0.44, 0.022, 0.28]} />
        <meshStandardMaterial color="#111b2e" metalness={0.35} roughness={0.5} />
      </mesh>

      {/* Center Handoff Divider Line */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.006, 0.25]} />
        <meshBasicMaterial color="#00E5FF" transparent opacity={0.45} />
      </mesh>

      {/* Mid-Air Handoff Zone Guide (Guided / Practice) */}
      {mode !== 'examination' && (
        <mesh position={[0, 0.085, 0]}>
          <ringGeometry args={[0.032, 0.036, 32]} />
          <meshBasicMaterial color="#10B981" transparent opacity={0.35} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* 6 Source Pegs (Left) + 6 Target Pegs (Right) */}
      {state.pegs.map((peg) => (
        <group key={peg.id} position={[peg.position.x, peg.position.y, peg.position.z]}>
          <mesh position={[0, 0.024, 0]} castShadow>
            <cylinderGeometry args={[0.0042, 0.0052, 0.048, 16]} />
            <meshStandardMaterial
              color={peg.side === 'target' ? '#10B981' : '#94a3b8'}
              metalness={0.85}
              roughness={0.22}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
            <ringGeometry args={[0.012, 0.017, 20]} />
            <meshBasicMaterial
              color={peg.side === 'target' ? '#10B981' : '#38BDF8'}
              transparent
              opacity={0.55}
            />
          </mesh>
        </group>
      ))}

      {/* 6 Color-Coded Transfer Rings */}
      {state.rings.map((ring) => (
        <group key={ring.id} position={[ring.position.x, ring.position.y, ring.position.z]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[0.016, 0.0055, 14, 28]} />
            <meshStandardMaterial
              color={ring.transferred ? '#10B981' : ring.color}
              emissive={ring.pendingReceiver ? '#F59E0B' : ring.owner ? ring.color : '#000000'}
              emissiveIntensity={ring.pendingReceiver ? 1.1 : ring.owner ? 0.55 : 0}
              roughness={0.25}
              metalness={0.2}
            />
          </mesh>
          {ring.pendingReceiver && (
            <Html position={[0, 0.032, 0]} center distanceFactor={1.1} style={{ pointerEvents: 'none' }}>
              <div className="whitespace-nowrap rounded bg-amber-400 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-slate-950">
                HANDOFF ARMED
              </div>
            </Html>
          )}
        </group>
      ))}

      {/* Left & Right Articulated Laparoscopic Graspers */}
      <LaparoscopicGrasper3D pose={leftPose} frozen={leftFrozen} accent="#00E5FF" />
      <LaparoscopicGrasper3D pose={rightPose} frozen={rightFrozen} accent="#14B8A6" />
    </group>
  );
}
