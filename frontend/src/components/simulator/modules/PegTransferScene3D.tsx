import { useMemo } from 'react';
import { Html, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { Vec3 } from '@astra/vision-engine';
import type { FulcrumPoseResult, PegTransferState, TrainingMode } from '@astra/simulation-engine';

interface Props {
  state: PegTransferState;
  leftPose: FulcrumPoseResult;
  rightPose: FulcrumPoseResult;
  leftFrozen: boolean;
  rightFrozen: boolean;
  mode: TrainingMode;
}

const shaftMaterial = { color: '#8d9b9e', metalness: .88, roughness: .25 };
const jawMaterial = { color: '#d5dfdc', metalness: .82, roughness: .28 };
const gripMaterial = { color: '#222b2c', metalness: .15, roughness: .54 };
const up = new THREE.Vector3(0, 1, 0);

function toVector3(point: Vec3) {
  return new THREE.Vector3(point.x, point.y, point.z);
}

/** The tips follow the same world-space endpoints the kinematics computes for the two jaws. */
function GrasperJaw({ end, side }: { end: THREE.Vector3; side: -1 | 1 }) {
  const root = new THREE.Vector3(side * .0034, 0, 0);
  const tip = end.clone().add(new THREE.Vector3(side * .002, 0, 0));
  const delta = tip.sub(root);
  const length = delta.length();

  return (
    <group position={root} quaternion={new THREE.Quaternion().setFromUnitVectors(up, delta.normalize())}>
      <RoundedBox args={[.004, .028, .006]} radius={.0017} smoothness={2} scale={[1, length / .028, 1]} position={[0, length / 2, 0]}>
        <meshStandardMaterial {...jawMaterial} />
      </RoundedBox>
      {[.37, .51, .65, .79].map(offset => (
        <mesh key={offset} position={[-side * .0019, length * offset, 0]}>
          <boxGeometry args={[.0008, .0013, .0048]} />
          <meshStandardMaterial {...jawMaterial} color="#667779" />
        </mesh>
      ))}
    </group>
  );
}

function LaparoscopicGrasper3D({ pose, frozen, accent }: {
  pose: FulcrumPoseResult;
  frozen: boolean;
  accent: string;
}) {
  const tip = toVector3(pose.shaftTip);
  const shaftUp = toVector3(pose.shaftDirection).negate();
  const lateral = new THREE.Vector3(Math.cos(pose.joints.yawRad), 0, -Math.sin(pose.joints.yawRad));
  const shaftCross = lateral.clone().cross(shaftUp);
  lateral.applyAxisAngle(shaftUp, pose.joints.rollRad);
  shaftCross.applyAxisAngle(shaftUp, pose.joints.rollRad);
  const rotation = new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(lateral, shaftUp, shaftCross)
  );
  const inverseRotation = rotation.clone().invert();
  const toLocal = (point: Vec3) => toVector3(point).sub(tip).applyQuaternion(inverseRotation);
  const length = tip.distanceTo(toVector3(pose.handleEnd));
  const accentColor = frozen ? '#ef6663' : accent;

  return (
    <group>
      <group position={toVector3(pose.trocarPivot)}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[.022, .019, .017, 24]} />
          <meshStandardMaterial {...gripMaterial} />
        </mesh>
        <mesh position={[0, 0, .009]}>
          <torusGeometry args={[.015, .002, 10, 24]} />
          <meshStandardMaterial {...shaftMaterial} color={accentColor} />
        </mesh>
      </group>
      <group position={tip} quaternion={rotation}>
        <mesh position={[0, length / 2, 0]} scale={[1, length, 1]} castShadow>
          <cylinderGeometry args={[.0047, .0042, 1, 20]} />
          <meshStandardMaterial {...shaftMaterial} />
        </mesh>
        <mesh position={[0, length - .025, 0]}>
          <cylinderGeometry args={[.007, .005, .036, 20]} />
          <meshStandardMaterial {...gripMaterial} />
        </mesh>
        <mesh position={[0, length - .015, 0]}>
          <cylinderGeometry args={[.0071, .0071, .004, 20]} />
          <meshStandardMaterial color={accentColor} roughness={.45} />
        </mesh>
        {[-1, 1].map(side => (
          <group key={side} position={[side * .013, length + .009, 0]}>
            <mesh position={[-side * .006, -.008, 0]} rotation={[0, 0, side * -.5]}>
              <capsuleGeometry args={[.003, .016, 4, 10]} />
              <meshStandardMaterial {...gripMaterial} />
            </mesh>
            <mesh scale={[.68, 1, 1]}>
              <torusGeometry args={[.013, .0031, 10, 24]} />
              <meshStandardMaterial {...gripMaterial} />
            </mesh>
          </group>
        ))}
        <mesh position={[0, .004, 0]}>
          <cylinderGeometry args={[.0057, .0058, .011, 16]} />
          <meshStandardMaterial {...jawMaterial} />
        </mesh>
        <GrasperJaw end={toLocal(pose.leftJawTip)} side={-1} />
        <GrasperJaw end={toLocal(pose.rightJawTip)} side={1} />
      </group>
      <mesh position={toVector3(pose.graspContact)}>
        <sphereGeometry args={[.0032, 12, 12]} />
        <meshBasicMaterial color={accentColor} toneMapped={false} />
      </mesh>
    </group>
  );
}

export function PegTransferScene3D({
  state, leftPose, rightPose, leftFrozen, rightFrozen, mode,
}: Props) {
  const occupied = useMemo(() => new Set(state.rings.map(ring => ring.pegId)), [state.rings]);

  return (
    <group>
      <RoundedBox args={[.47, .03, .31]} radius={.012} smoothness={3} position={[0, -.015, 0]} receiveShadow>
        <meshStandardMaterial color="#172321" roughness={.66} metalness={.12} />
      </RoundedBox>
      <RoundedBox args={[.42, .019, .267]} radius={.006} smoothness={3} position={[0, .0035, 0]} receiveShadow>
        <meshStandardMaterial color="#51655f" roughness={.5} metalness={.16} />
      </RoundedBox>
      <mesh position={[0, .0135, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[.0018, .239]} />
        <meshBasicMaterial color="#acbab4" />
      </mesh>

      {mode !== 'examination' && (
        <mesh position={[0, .085, 0]}>
          <ringGeometry args={[.032, .034, 32]} />
          <meshBasicMaterial color="#a4e48b" transparent opacity={.5} side={THREE.DoubleSide} />
        </mesh>
      )}

      {state.pegs.map(peg => (
        <group key={peg.id} position={[peg.position.x, peg.position.y, peg.position.z]}>
          <mesh position={[0, .023, 0]} castShadow>
            <capsuleGeometry args={[.0043, .038, 5, 14]} />
            <meshStandardMaterial {...shaftMaterial} />
          </mesh>
          <mesh position={[0, .0005, 0]}>
            <cylinderGeometry args={[.011, .012, .0035, 22]} />
            <meshStandardMaterial {...jawMaterial} color={peg.side === 'target'
              ? (occupied.has(peg.id) ? '#79ba78' : '#b9d0a3')
              : '#839aab'} />
          </mesh>
        </group>
      ))}

      {state.rings.map((ring) => (
        <group key={ring.id} position={[ring.position.x, ring.position.y, ring.position.z]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <torusGeometry args={[.016, .0055, 14, 32]} />
            <meshPhysicalMaterial
              color={ring.transferred ? '#83c97b' : ring.color}
              emissive={ring.pendingReceiver ? '#f59e0b' : ring.owner ? ring.color : '#000000'}
              emissiveIntensity={ring.pendingReceiver ? .65 : ring.owner ? .25 : 0}
              roughness={.4}
              clearcoat={.25}
            />
          </mesh>
          {ring.pendingReceiver && (
            <Html position={[0, .032, 0]} center distanceFactor={1.1} style={{ pointerEvents: 'none' }}>
              <div className="whitespace-nowrap rounded bg-amber-400 px-1.5 py-0.5 font-mono-tech text-[9px] font-bold text-slate-950">
                Handoff ready
              </div>
            </Html>
          )}
        </group>
      ))}

      <LaparoscopicGrasper3D pose={leftPose} frozen={leftFrozen} accent="#9ee7ef" />
      <LaparoscopicGrasper3D pose={rightPose} frozen={rightFrozen} accent="#aee297" />
    </group>
  );
}
