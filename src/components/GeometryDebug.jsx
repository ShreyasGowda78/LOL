import { useEffect, useMemo } from 'react';
import { buildSolidRoseGeometry } from '../geometry/roseMath';
import { useRoseStore } from '../store/useRoseStore';

/**
 * 4-mode geometry viewer:
 *   - 'solid'      : shaded pink English garden rose (keyed so material never leaks!)
 *   - 'wireframe'  : surface continuity & curvature wireframe
 *   - 'normals'    : smooth outward normal visualization
 *   - 'typography' : no mismatched static petal occluder covering moving text phrases!
 */
export default function GeometryDebug() {
  const viewMode = useRoseStore((s) => s.viewMode);

  // Built at resting 78% bloom (0.78)
  const geometry = useMemo(() => buildSolidRoseGeometry(0.78, 38, 24), []);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  if (viewMode === 'solid') {
    return (
      <mesh key="solid" geometry={geometry} name="rose-solid-debug">
        <meshStandardMaterial
          vertexColors
          color="#ffffff"
          roughness={0.56}
          metalness={0.04}
          side={2}
        />
      </mesh>
    );
  }

  if (viewMode === 'wireframe') {
    return (
      <mesh key="wireframe" geometry={geometry} name="rose-wireframe-debug">
        <meshBasicMaterial color="#ff83b5" wireframe transparent opacity={0.48} />
      </mesh>
    );
  }

  if (viewMode === 'normals') {
    return (
      <mesh key="normals" geometry={geometry} name="rose-normals-debug">
        <meshNormalMaterial side={2} />
      </mesh>
    );
  }

  // Typography mode: leave text phrases 100% unobstructed from every angle!
  return null;
}
