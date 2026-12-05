import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

interface Props {
  intensity?: number;
}

/**
 * Loads the self-hosted Poly Haven Lebombo CC0 panorama (/images/heart-studio.webp)
 * as a local Equirectangular reflection map for crisp wet-tissue and glass PBR reflections
 * with zero external CDN requests.
 */
export function LocalStudioEnvironment({ intensity = 0.75 }: Props) {
  const scene = useThree((s) => s.scene);

  useEffect(() => {
    let disposed = false;
    const loader = new THREE.TextureLoader();
    const prevEnv = scene.environment;
    const prevIntensity = scene.environmentIntensity;

    loader.load(
      '/images/heart-studio.webp',
      (texture) => {
        if (disposed) {
          texture.dispose();
          return;
        }
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.colorSpace = THREE.SRGBColorSpace;
        scene.environment = texture;
        scene.environmentIntensity = intensity;
      },
      undefined,
      () => {
        // Silently retain fallback lighting if panorama is unavailable
      }
    );

    return () => {
      disposed = true;
      const current = scene.environment;
      scene.environment = prevEnv;
      scene.environmentIntensity = prevIntensity;
      if (current && current !== prevEnv) {
        current.dispose();
      }
    };
  }, [scene, intensity]);

  return null;
}
