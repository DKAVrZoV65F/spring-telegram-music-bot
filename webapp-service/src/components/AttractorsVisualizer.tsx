// components/AttractorsVisualizer.tsx
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface AttractorsVisualizerProps {
  audioContext: AudioContext;
  analyser: AnalyserNode;
  isPlaying: boolean;
  theme: 'light' | 'dark';
}

export const AttractorsVisualizer = ({ audioContext, analyser, isPlaying, theme }: AttractorsVisualizerProps) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const particlesRef = useRef<THREE.Points | null>(null);
  const animationRef = useRef<number>(0);
  const dataArrayRef = useRef<Uint8Array>(new Uint8Array(analyser.frequencyBinCount));
  const attractorsRef = useRef<THREE.Vector3[]>([]);
  const particleVelocitiesRef = useRef<THREE.Vector3[]>([]);
  const particlePositionsRef = useRef<THREE.Vector3[]>([]);
  const particleSizesRef = useRef<Float32Array | null>(null);
  const timeRef = useRef<number>(0);

  useEffect(() => {
    if (!mountRef.current) return;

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

    const attractors = [];
    for (let i = 0; i < 5; i++) {
      const attractor = new THREE.Vector3(
        (Math.random() - 0.5) * 1000,
        (Math.random() - 0.5) * 1000,
        (Math.random() - 0.5) * 1000
      );
      attractors.push(attractor);
    }
    attractorsRef.current = attractors;

    const particleCount = 100000;
    const positions = new Float32Array(particleCount * 3);
    const sizes = new Float32Array(particleCount);

    const particlePositions = [];
    const particleVelocities = [];
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 2000;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 2000;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 2000;
      sizes[i] = 2 + Math.random() * 4;

      particlePositions.push(new THREE.Vector3(
        positions[i * 3],
        positions[i * 3 + 1],
        positions[i * 3 + 2]
      ));
      particleVelocities.push(new THREE.Vector3(
        (Math.random() - 0.5) * 0.5,
        (Math.random() - 0.5) * 0.5,
        (Math.random() - 0.5) * 0.5
      ));
    }
    particlePositionsRef.current = particlePositions;
    particleVelocitiesRef.current = particleVelocities;
    particleSizesRef.current = sizes;

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const particleColor = theme === 'dark' ? 0xffffff : 0x000000;
    const material = new THREE.ShaderMaterial({
      uniforms: {
        color: { value: new THREE.Color(particleColor) },
        pointSize: { value: 1.0 }
      },
      vertexShader: `
        attribute float size;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * (300.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 color;
        void main() {
          float r = 0.0, delta = 0.0, alpha = 1.0;
          vec2 cxy = 2.0 * gl_PointCoord - 1.0;
          r = dot(cxy, cxy);
          if (r > 1.0) {
            discard;
          }
          gl_FragColor = vec4(color, 1.0 - r * r);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending
    });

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
      cancelAnimationFrame(animationRef.current);
    };
  }, [theme]);

  useEffect(() => {
    if (!sceneRef.current || !cameraRef.current || !rendererRef.current || !particlesRef.current) {
      return;
    }

    const animate = () => {
      animationRef.current = requestAnimationFrame(animate);
      timeRef.current += 0.01;

      if (isPlaying) {
        analyser.getByteFrequencyData(dataArrayRef.current);
      }
      const dataArray = dataArrayRef.current;
      const avgAmplitude = dataArray.reduce((a, b) => a + b, 0) / dataArray.length / 255;
      const bassAmplitude = dataArray.slice(0, 10).reduce((a, b) => a + b, 0) / 10 / 255;

      attractorsRef.current.forEach((attractor, index) => {
        const speed = 0.1 + index * 0.02;
        attractor.x = Math.sin(timeRef.current * speed * (1 + bassAmplitude)) * 600;
        attractor.y = Math.cos(timeRef.current * speed * 0.7) * 400;
        attractor.z = Math.sin(timeRef.current * speed * 0.5) * 500;
      });

      const positions = particlesRef.current!.geometry.attributes.position.array as Float32Array;
      const sizes = particleSizesRef.current!;
      const particlePositions = particlePositionsRef.current;
      const particleVelocities = particleVelocitiesRef.current;

      const attractionStrength = 0.1 + avgAmplitude * 0.5;

      for (let i = 0; i < particlePositions.length; i++) {
        const particle = particlePositions[i];
        const velocity = particleVelocities[i];

        let closestAttractor: THREE.Vector3 | null = null;
        let minDistance = Infinity;
        attractorsRef.current.forEach(attractor => {
          const distance = particle.distanceTo(attractor);
          if (distance < minDistance) {
            minDistance = distance;
            closestAttractor = attractor;
          }
        });

        if (closestAttractor) {
          const direction = new THREE.Vector3().subVectors(closestAttractor, particle);
          direction.normalize();
          direction.multiplyScalar(attractionStrength);

          velocity.add(direction);
        }

        velocity.x += (Math.random() - 0.5) * 0.02;
        velocity.y += (Math.random() - 0.5) * 0.02;
        velocity.z += (Math.random() - 0.5) * 0.02;

        velocity.multiplyScalar(0.97);
        particle.add(velocity);

        positions[i * 3] = particle.x;
        positions[i * 3 + 1] = particle.y;
        positions[i * 3 + 2] = particle.z;

        sizes[i] = 2 + avgAmplitude * 10;
      }

      cameraRef.current.position.x = Math.sin(timeRef.current * 0.1) * 1200;
      cameraRef.current.position.z = Math.cos(timeRef.current * 0.1) * 1200;
      cameraRef.current.lookAt(sceneRef.current.position);

      particlesRef.current!.geometry.attributes.position.needsUpdate = true;
      particlesRef.current!.geometry.attributes.size.needsUpdate = true;

      rendererRef.current!.render(sceneRef.current!, cameraRef.current!);
    };

    animate();

    return () => {
      cancelAnimationFrame(animationRef.current);
    };
  }, [isPlaying, analyser]);

  useEffect(() => {
    if (!sceneRef.current || !particlesRef.current) return;

    const material = (particlesRef.current.material as THREE.ShaderMaterial);
    const particleColor = theme === 'dark' ? 0xffffff : 0x000000;
    material.uniforms.color.value.set(particleColor);
    material.needsUpdate = true;

    sceneRef.current.background = new THREE.Color(theme === 'dark' ? 0x000000 : 0xffffff);
    if (rendererRef.current) {
      rendererRef.current.setClearColor(theme === 'dark' ? 0x000000 : 0xffffff, theme === 'light' ? 0 : 1);
    }
  }, [theme]);

  return <div ref={mountRef} className="absolute inset-0 z-0" />;
};