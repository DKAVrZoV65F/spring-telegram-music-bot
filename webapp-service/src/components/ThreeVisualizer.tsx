import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface ThreeVisualizerProps {
  audioContext: AudioContext;
  analyser: AnalyserNode;
  isPlaying: boolean;
  theme: 'light' | 'dark';
}

export const ThreeVisualizer = ({ audioContext, analyser, isPlaying, theme }: ThreeVisualizerProps) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const particlesRef = useRef<THREE.Points | null>(null);
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const animationRef = useRef<number>(0);
  const countRef = useRef<number>(0);
  const prevValuesRef = useRef<Float32Array | null>(null);
  const targetAmplitudesRef = useRef<Float32Array | null>(null);
  const currentAmplitudesRef = useRef<Float32Array | null>(null);
  const speedFactorsRef = useRef<Float32Array | null>(null);

  const baseSpeedRef = useRef(0.005);
  const targetSpeedRef = useRef(0.005);
  const currentSpeedRef = useRef(0.005);
  const peakVolumeRef = useRef(0);

  useEffect(() => {
    if (!analyser || !mountRef.current) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 1, 10000);
    camera.position.z = 1000;
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ 
      antialias: true, 
      alpha: theme === 'light',
      powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    rendererRef.current = renderer;
    
    mountRef.current.innerHTML = '';
    mountRef.current.appendChild(renderer.domElement);

    const SEPARATION = 100, AMOUNTX = 50, AMOUNTY = 50;
    const numParticles = AMOUNTX * AMOUNTY;
    
    const positions = new Float32Array(numParticles * 3);
    const scales = new Float32Array(numParticles);
    prevValuesRef.current = new Float32Array(numParticles);
    targetAmplitudesRef.current = new Float32Array(numParticles);
    currentAmplitudesRef.current = new Float32Array(numParticles);
    speedFactorsRef.current = new Float32Array(numParticles);

    let i = 0, j = 0;
    for (let ix = 0; ix < AMOUNTX; ix++) {
      for (let iy = 0; iy < AMOUNTY; iy++) {
        positions[i] = ix * SEPARATION - ((AMOUNTX * SEPARATION) / 2);
        positions[i + 1] = 0;
        positions[i + 2] = iy * SEPARATION - ((AMOUNTY * SEPARATION) / 2);
        scales[j] = 1;
        prevValuesRef.current[j] = 0;
        targetAmplitudesRef.current[j] = 0;
        currentAmplitudesRef.current[j] = 0;

        speedFactorsRef.current[j] = 0.01 + Math.random() * 0.02;
        
        i += 3;
        j++;
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('scale', new THREE.BufferAttribute(scales, 1));

    const particleColor = theme === 'dark' ? 0xffffff : 0x000000;
    const material = new THREE.ShaderMaterial({
      uniforms: {
        color: { value: new THREE.Color(particleColor) },
      },
      vertexShader: `
        attribute float scale;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = scale * (300.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 color;
        void main() {
          if (length(gl_PointCoord - vec2(0.5, 0.5)) > 0.475) discard;
          gl_FragColor = vec4(color, 1.0);
        }
      `,
      transparent: theme === 'light',
    });

    materialRef.current = material;
    const particles = new THREE.Points(geometry, material);
    particlesRef.current = particles;
    scene.add(particles);

    const handleResize = () => {
      if (!cameraRef.current || !rendererRef.current) return;
      cameraRef.current.aspect = window.innerWidth / window.innerHeight;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener('resize', handleResize);
    
    return () => {
      window.removeEventListener('resize', handleResize);
      if (rendererRef.current) {
        rendererRef.current.dispose();
      }
    };
  }, [analyser]);

  useEffect(() => {
    if (!analyser || !sceneRef.current || !cameraRef.current || 
        !rendererRef.current || !particlesRef.current) return;

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    const particles = particlesRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    const renderer = rendererRef.current;

    const lerp = (start: number, end: number, t: number) => {
      return start * (1 - t) + end * t;
    };

    const animate = () => {
      animationRef.current = requestAnimationFrame(animate);

      if (isPlaying) {
        analyser.getByteFrequencyData(dataArray);
      }

      const pos = particles.geometry.attributes.position.array as Float32Array;
      const scaleAttr = particles.geometry.attributes.scale.array as Float32Array;
      
      if (!targetAmplitudesRef.current || !currentAmplitudesRef.current || !speedFactorsRef.current) return;

      let i = 0, j = 0;
      let overallVolume = 0;

      if (isPlaying) {
        for (let k = 0; k < dataArray.length; k++) {
          overallVolume += dataArray[k];
        }
        overallVolume /= dataArray.length;

        if (overallVolume > peakVolumeRef.current) {
          peakVolumeRef.current = overallVolume;
        } else {
          peakVolumeRef.current = lerp(peakVolumeRef.current, overallVolume, 0.05);
        }
      }

      if (isPlaying) {
        targetSpeedRef.current = 0.03 + (peakVolumeRef.current / 255) * 0.15;
      } else {
        targetSpeedRef.current = 0.005;
      }

      currentSpeedRef.current = lerp(currentSpeedRef.current, targetSpeedRef.current, 0.1);

      countRef.current += currentSpeedRef.current;

      for (let ix = 0; ix < 50; ix++) {
        for (let iy = 0; iy < 50; iy++) {
          const waveValue = (
            Math.sin((ix + countRef.current) * 0.3) + 
            Math.sin((iy + countRef.current) * 0.5)
          );

          let targetAmplitude;
          if (isPlaying) {
            const frequencyFactor = dataArray[j % dataArray.length] / 255;
            targetAmplitude = 20 + frequencyFactor * 100 * (1 + currentSpeedRef.current * 5);
          } else {
            targetAmplitude = 5 + Math.sin(countRef.current * 0.1 + j) * 2;
          }

          targetAmplitudesRef.current[j] = targetAmplitude;
          currentAmplitudesRef.current[j] = lerp(
            currentAmplitudesRef.current[j], 
            targetAmplitudesRef.current[j], 
            0.1
          );

          const animatedValue = waveValue * currentAmplitudesRef.current[j];

          const currentValue = pos[i + 1];
          const newValue = currentValue + (animatedValue - currentValue) * 0.1;
          
          pos[i + 1] = newValue;

          let targetSize;
          if (isPlaying) {
            const volumeFactor = peakVolumeRef.current / 255;
            const frequencyFactor = dataArray[j % dataArray.length] / 255;
            targetSize = 10 + volumeFactor * 25 + frequencyFactor * 20 * (1 + currentSpeedRef.current * 3);
          } else {
            targetSize = 8 + Math.abs(Math.sin(countRef.current * 0.1 + j * 0.01)) * 4;
          }

          scaleAttr[j] = lerp(scaleAttr[j], targetSize, 0.1);
          
          i += 3;
          j++;
        }
      }

      particles.geometry.attributes.position.needsUpdate = true;
      particles.geometry.attributes.scale.needsUpdate = true;
      renderer.render(scene, camera);
    };

    animate();
    
    return () => {
      cancelAnimationFrame(animationRef.current);
    };
  }, [analyser, isPlaying]);

  useEffect(() => {
    if (!sceneRef.current || !materialRef.current) return;

    const particleColor = theme === 'dark' ? 0xffffff : 0x000000;
    materialRef.current.uniforms.color.value.set(particleColor);
    materialRef.current.transparent = theme === 'light';
    materialRef.current.needsUpdate = true;

    sceneRef.current.background = new THREE.Color(theme === 'dark' ? 0x000000 : 0xffffff);

    if (rendererRef.current) {
      rendererRef.current.setClearColor(theme === 'dark' ? 0x000000 : 0xffffff, theme === 'light' ? 0 : 1);
    }
  }, [theme]);

  return <div ref={mountRef} className="absolute inset-0 z-0" />;
};