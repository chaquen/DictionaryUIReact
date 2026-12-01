import { useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';

/**
 * 3D scene of Zib's ship (#16), made only of simple shapes (nothing is
 * downloaded). Every thing can be clicked; it changes when its step is done.
 * The page also lists the things as buttons, so the room works without it.
 */

const HIGHLIGHT = '#ffd43b';

/** A clickable group: shows the name on hover and a glow when selected. */
function Thing({ id, name, position, selected, onSelect, children }) {
  const [hovered, setHovered] = useState(false);
  return (
    <group
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(id);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = '';
      }}
    >
      {children({ glow: selected === id ? 0.6 : hovered ? 0.3 : 0 })}
      {(hovered || selected === id) && (
        <Html center position={[0, 0.75, 0]} pointerEvents="none" zIndexRange={[10, 0]}>
          <span className="badge text-bg-dark">{name}</span>
        </Html>
      )}
    </group>
  );
}

const glowProps = (glow) => ({ emissive: HIGHLIGHT, emissiveIntensity: glow });

function Flashlight({ on, glow }) {
  return (
    <group rotation={[0, 0, Math.PI / 2]}>
      <mesh castShadow>
        <cylinderGeometry args={[0.07, 0.07, 0.4, 16]} />
        <meshStandardMaterial color="#495057" {...glowProps(glow)} />
      </mesh>
      <mesh position={[0, 0.22, 0]}>
        <cylinderGeometry args={[0.11, 0.07, 0.08, 16]} />
        <meshStandardMaterial color={on ? '#fff3bf' : '#868e96'} emissive={on ? '#fff3bf' : HIGHLIGHT} emissiveIntensity={on ? 1 : glow} />
      </mesh>
    </group>
  );
}

function Desk({ open, glow }) {
  return (
    <group>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.4, 0.9, 0.7]} />
        <meshStandardMaterial color="#5c7cfa" />
      </mesh>
      {/* The drawer slides out when it is open. */}
      <mesh position={[0, 0.55, open ? 0.6 : 0.36]}>
        <boxGeometry args={[0.8, 0.25, 0.1]} />
        <meshStandardMaterial color="#748ffc" {...glowProps(glow)} />
      </mesh>
      <mesh position={[0, 0.55, open ? 0.67 : 0.43]}>
        <boxGeometry args={[0.25, 0.05, 0.05]} />
        <meshStandardMaterial color="#dee2e6" />
      </mesh>
    </group>
  );
}

function MetalBox({ open, glow }) {
  return (
    <group>
      <mesh position={[0, 0.2, 0]} castShadow>
        <boxGeometry args={[0.6, 0.4, 0.45]} />
        <meshStandardMaterial color="#adb5bd" metalness={0.6} roughness={0.35} {...glowProps(glow)} />
      </mesh>
      {/* The lid turns open after unlocking it. */}
      <group position={[0, 0.4, -0.225]} rotation={[open ? -1.9 : 0, 0, 0]}>
        <mesh position={[0, 0.03, 0.225]}>
          <boxGeometry args={[0.62, 0.06, 0.47]} />
          <meshStandardMaterial color="#ced4da" metalness={0.6} roughness={0.35} {...glowProps(glow)} />
        </mesh>
      </group>
      {!open && (
        <mesh position={[0, 0.25, 0.235]}>
          <boxGeometry args={[0.1, 0.12, 0.03]} />
          <meshStandardMaterial color="#f59f00" />
        </mesh>
      )}
    </group>
  );
}

function Engine({ on, glow }) {
  const ring = useRef();
  useFrame((_, delta) => {
    if (on && ring.current) ring.current.rotation.z += delta * 2;
  });
  return (
    <group>
      <mesh position={[0, 0.8, 0]} castShadow>
        <cylinderGeometry args={[0.45, 0.55, 1.6, 24]} />
        <meshStandardMaterial color="#495057" metalness={0.5} roughness={0.4} {...glowProps(glow)} />
      </mesh>
      <mesh ref={ring} position={[0, 0.9, 0.5]}>
        <torusGeometry args={[0.25, 0.05, 12, 32]} />
        <meshStandardMaterial color={on ? '#69db7c' : '#343a40'} emissive={on ? '#69db7c' : '#000000'} emissiveIntensity={on ? 1.2 : 0} />
      </mesh>
    </group>
  );
}

function MapScreen({ on, glow }) {
  return (
    <group>
      <mesh>
        <boxGeometry args={[1.8, 1, 0.05]} />
        <meshStandardMaterial color={on ? '#1c3d7a' : '#111111'} emissive={on ? '#1c3d7a' : HIGHLIGHT} emissiveIntensity={on ? 0.8 : glow} />
      </mesh>
      {on &&
        [
          [-0.6, 0.25],
          [-0.2, -0.2],
          [0.3, 0.3],
          [0.55, -0.1],
        ].map(([x, y], i) => (
          <mesh key={i} position={[x, y, 0.04]}>
            <sphereGeometry args={[i === 2 ? 0.07 : 0.04, 12, 12]} />
            <meshStandardMaterial color={i === 2 ? '#ffd43b' : '#ffffff'} emissive={i === 2 ? '#ffd43b' : '#ffffff'} emissiveIntensity={1} />
          </mesh>
        ))}
    </group>
  );
}

function RedButton({ glow }) {
  return (
    <mesh>
      <cylinderGeometry args={[0.12, 0.14, 0.08, 24]} />
      <meshStandardMaterial color="#fa5252" emissive={glow ? HIGHLIGHT : '#fa5252'} emissiveIntensity={glow || 0.25} />
    </mesh>
  );
}

function Alien({ glow, happy }) {
  const body = useRef();
  useFrame(({ clock }) => {
    if (body.current) body.current.position.y = 0.45 + Math.sin(clock.elapsedTime * (happy ? 6 : 2)) * (happy ? 0.08 : 0.03);
  });
  return (
    <group ref={body}>
      <mesh castShadow>
        <sphereGeometry args={[0.35, 24, 24]} />
        <meshStandardMaterial color="#51cf66" {...glowProps(glow)} />
      </mesh>
      {[-0.15, 0, 0.15].map((x) => (
        <group key={x} position={[x, 0.1 + (x === 0 ? 0.06 : 0), 0.3]}>
          <mesh>
            <sphereGeometry args={[0.08, 12, 12]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          <mesh position={[0, 0, 0.06]}>
            <sphereGeometry args={[0.035, 8, 8]} />
            <meshStandardMaterial color="#212529" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** On narrow screens (phones) the camera moves back so the whole ship fits. */
function FitCamera() {
  const { camera, size } = useThree();
  const narrow = size.width < size.height * 1.1;
  useEffect(() => {
    camera.position.set(0, narrow ? 2.8 : 2.2, narrow ? 7.5 : 5);
    camera.updateProjectionMatrix();
  }, [camera, narrow]);
  return null;
}

/** Where each thing is in the ship. */
const POSITIONS = {
  flashlight: [-1.6, 0.08, 1.2],
  drawer: [-1.4, 0, -1.1],
  box: [0.1, 0, 0.2],
  engine: [2.1, 0, -1.1],
  map: [0.2, 2, -1.95],
  button: [-1.0, 0.94, -1.1],
  zib: [1.2, 0, 1.0],
};

export default function ShipScene({ visible, done, dark, escaped, selected, onSelect, names }) {
  const has = (id) => done.includes(id);
  const show = (id) => visible.includes(id);
  const thing = (id, render) =>
    show(id) && (
      <Thing key={id} id={id} name={names[id]} position={POSITIONS[id]} selected={selected} onSelect={onSelect}>
        {render}
      </Thing>
    );

  return (
    <Canvas shadows="percentage" camera={{ position: [0, 2.2, 5], fov: 50 }} aria-label="Zib's ship in 3D">
      <color attach="background" args={[dark ? '#05060a' : '#1b1f3b']} />
      <ambientLight intensity={dark ? 0.04 : 0.55} />
      {!dark && <directionalLight position={[2, 5, 3]} intensity={0.9} castShadow />}
      {/* Before the light is on, only a faint glow around the flashlight. */}
      <pointLight position={dark ? [-1.6, 0.6, 1.4] : [-1.4, 1.2, 1.6]} intensity={dark ? 0.8 : 6} distance={dark ? 1.6 : 10} color="#fff3bf" />
      {has('battery') && <pointLight position={[2.1, 1, -0.4]} intensity={3} distance={3} color="#69db7c" />}

      {/* Floor and walls of the ship */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[4, 48]} />
        <meshStandardMaterial color="#343a40" />
      </mesh>
      <mesh position={[0, 1.6, -2.1]} receiveShadow>
        <planeGeometry args={[7, 3.2]} />
        <meshStandardMaterial color="#495057" />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 3.3, 1.6, -0.6]} rotation={[0, -side * 1.2, 0]}>
          <planeGeometry args={[3.4, 3.2]} />
          <meshStandardMaterial color="#3d434a" />
        </mesh>
      ))}
      {/* The round window of the ship */}
      <mesh position={[-2.2, 2.1, -2.08]}>
        <circleGeometry args={[0.35, 32]} />
        <meshStandardMaterial color="#74c0fc" emissive="#1c7ed6" emissiveIntensity={dark ? 0.05 : 0.4} />
      </mesh>

      {thing('flashlight', ({ glow }) => <Flashlight on={has('light')} glow={glow} />)}
      {thing('drawer', ({ glow }) => <Desk open={has('drawer')} glow={glow} />)}
      {thing('box', ({ glow }) => <MetalBox open={has('unlock')} glow={glow} />)}
      {thing('engine', ({ glow }) => <Engine on={has('battery')} glow={glow} />)}
      {thing('map', ({ glow }) => <MapScreen on={has('battery')} glow={glow} />)}
      {thing('button', ({ glow }) => <RedButton glow={glow} />)}
      {thing('zib', ({ glow }) => <Alien glow={glow} happy={escaped} />)}

      <FitCamera />
      <OrbitControls
        enablePan={false}
        minDistance={3}
        maxDistance={8.5}
        minPolarAngle={0.6}
        maxPolarAngle={1.45}
        minAzimuthAngle={-0.8}
        maxAzimuthAngle={0.8}
        target={[0, 0.8, 0]}
      />
    </Canvas>
  );
}
