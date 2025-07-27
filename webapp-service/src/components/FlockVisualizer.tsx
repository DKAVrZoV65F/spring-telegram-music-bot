// components/FlockVisualizer.tsx
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface FlockVisualizerProps {
  audioContext: AudioContext;
  analyser: AnalyserNode;
  isPlaying: boolean;
  theme: 'light' | 'dark';
}

export const FlockVisualizer = ({ audioContext, analyser, isPlaying, theme }: FlockVisualizerProps) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const particlesRef = useRef<THREE.InstancedMesh | null>(null);
  const animationRef = useRef<number>(0);
  const dataArrayRef = useRef<Uint8Array>(new Uint8Array(analyser.frequencyBinCount));
  const boidsRef = useRef<any[]>([]);
  const dummy = useRef(new THREE.Object3D());
  const timeRef = useRef<number>(0);

  const BOID_COUNT = 300;
  const MAX_SPEED = 2.0;
  const NEIGHBOR_RADIUS = 100;
  const SEPARATION_DISTANCE = 30;

  useEffect(() => {
    if (!mountRef.current) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 1, 3000);
    camera.position.set(0, 0, 1000);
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

    const geometry = new THREE.ConeGeometry(3, 10, 3);
    geometry.rotateX(Math.PI / 2);

    const particleColor = theme === 'dark' ? 0x4ade80 : 0x3b82f6;
    const material = new THREE.MeshBasicMaterial({ 
      color: particleColor,
      transparent: true,
      opacity: 0.8
    });

    const particles = new THREE.InstancedMesh(geometry, material, BOID_COUNT);
    particlesRef.current = particles;
    scene.add(particles);

    const boids = [];
    for (let i = 0; i < BOID_COUNT; i++) {
      boids.push({
        position: new THREE.Vector3(
          (Math.random() - 0.5) * 500,
          (Math.random() - 0.5) * 500,
          (Math.random() - 0.5) * 500
        ),
        velocity: new THREE.Vector3(
          (Math.random() - 0.5) * MAX_SPEED,
          (Math.random() - 0.5) * MAX_SPEED,
          (Math.random() - 0.5) * MAX_SPEED
        ),
        acceleration: new THREE.Vector3(),
      });
    }
    boidsRef.current = boids;

    const light = new THREE.DirectionalLight(0xffffff, 1);
    light.position.set(1, 1, 1);
    scene.add(light);

    const ambientLight = new THREE.AmbientLight(0x404040);
    scene.add(ambientLight);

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

      const boids = boidsRef.current;
      const particles = particlesRef.current!;

      const alignmentFactor = 0.1 + bassAmplitude * 0.3;
      const cohesionFactor = 0.03 + avgAmplitude * 0.1;
      const separationFactor = 0.05 + bassAmplitude * 0.2;
      const maxSpeed = MAX_SPEED * (1 + avgAmplitude * 0.5);

      for (let i = 0; i < boids.length; i++) {
        const boid = boids[i];
        boid.acceleration.set(0, 0, 0);

        const alignment = new THREE.Vector3();
        const cohesion = new THREE.Vector3();
        const separation = new THREE.Vector3();
        let neighbors = 0;

        for (let j = 0; j < boids.length; j++) {
          if (i !== j) {
            const other = boids[j];
            const distance = boid.position.distanceTo(other.position);

            if (distance < NEIGHBOR_RADIUS) {
              alignment.add(other.velocity);

              cohesion.add(other.position);

              if (distance < SEPARATION_DISTANCE) {
                const diff = new THREE.Vector3().subVectors(boid.position, other.position);
                diff.divideScalar(distance);
                separation.add(diff);
              }

              neighbors++;
            }
          }
        }

        if (neighbors > 0) {
          alignment.divideScalar(neighbors);
          alignment.sub(boid.velocity);
          alignment.multiplyScalar(alignmentFactor);

          cohesion.divideScalar(neighbors);
          cohesion.sub(boid.position);
          cohesion.normalize();
          cohesion.multiplyScalar(cohesionFactor);

          separation.divideScalar(neighbors);
          separation.normalize();
          separation.multiplyScalar(separationFactor);

          boid.acceleration.add(alignment);
          boid.acceleration.add(cohesion);
          boid.acceleration.add(separation);
        }

        const margin = 200;
        const turnFactor = 0.05;
        if (boid.position.x < -margin) boid.acceleration.x += turnFactor;
        if (boid.position.x > margin) boid.acceleration.x -= turnFactor;
        if (boid.position.y < -margin) boid.acceleration.y += turnFactor;
        if (boid.position.y > margin) boid.acceleration.y -= turnFactor;
        if (boid.position.z < -margin) boid.acceleration.z += turnFactor;
        if (boid.position.z > margin) boid.acceleration.z -= turnFactor;

        boid.velocity.add(boid.acceleration);
        boid.velocity.clampLength(0, maxSpeed);
        boid.position.add(boid.velocity);

        dummy.current.position.copy(boid.position);

        if (boid.velocity.lengthSq() > 0.001) {
          dummy.current.lookAt(boid.position.clone().add(boid.velocity));
        }
        
        dummy.current.updateMatrix();
        particles.setMatrixAt(i, dummy.current.matrix);
      }

      particles.instanceMatrix.needsUpdate = true;

      cameraRef.current.position.x = Math.sin(timeRef.current * 0.05) * 800;
      cameraRef.current.position.z = Math.cos(timeRef.current * 0.05) * 800;
      cameraRef.current.lookAt(sceneRef.current.position);

      rendererRef.current!.render(sceneRef.current!, cameraRef.current!);
    };

    animate();

    return () => {
      cancelAnimationFrame(animationRef.current);
    };
  }, [isPlaying, analyser]);

  useEffect(() => {
    if (!sceneRef.current || !particlesRef.current) return;

    const material = particlesRef.current.material as THREE.MeshBasicMaterial;
    const particleColor = theme === 'dark' ? 0x4ade80 : 0x3b82f6;
    material.color.set(particleColor);
    material.needsUpdate = true;

    sceneRef.current.background = new THREE.Color(theme === 'dark' ? 0x000000 : 0xffffff);
    if (rendererRef.current) {
      rendererRef.current.setClearColor(theme === 'dark' ? 0x000000 : 0xffffff, theme === 'light' ? 0 : 1);
    }
  }, [theme]);

  return <div ref={mountRef} className="absolute inset-0 z-0" />;
};