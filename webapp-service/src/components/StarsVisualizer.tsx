// components/StarsVisualizer.tsx
import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface StarsVisualizerProps {
  audioContext: AudioContext;
  analyser: AnalyserNode;
  isPlaying: boolean;
  theme: 'light' | 'dark';
}

export const StarsVisualizer = ({ audioContext, analyser, isPlaying, theme }: StarsVisualizerProps) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const particlesRef = useRef<THREE.Points | null>(null);
  const animationRef = useRef<number>(0);
  const dataArrayRef = useRef<Uint8Array>(new Uint8Array(analyser.frequencyBinCount));
  const sizesRef = useRef<Float32Array | null>(null);
  const colorsRef = useRef<Float32Array | null>(null);
  const timeRef = useRef<number>(0);

  useEffect(() => {
    if (!mountRef.current) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 1, 3000);
    camera.position.z = 1000;
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ 
      antialias: true, 
      alpha: true,
      powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    rendererRef.current = renderer;

    mountRef.current.innerHTML = '';
    mountRef.current.appendChild(renderer.domElement);

    const particleCount = 50000;
    const positions = new Float32Array(particleCount * 3);
    const sizes = new Float32Array(particleCount);
    const colors = new Float32Array(particleCount * 3);

    const colorPalette = [
      new THREE.Color(0x4cc9f0), // Голубой
      new THREE.Color(0x4361ee), // Синий
      new THREE.Color(0x3a0ca3), // Фиолетовый
      new THREE.Color(0xf72585), // Розовый
      new THREE.Color(0x7209b7), // Пурпурный
    ];

    for (let i = 0; i < particleCount; i++) {
      const radius = 800 + Math.random() * 700;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = radius * Math.cos(phi);

      sizes[i] = 0.5 + Math.random() * 3;

      const colorIdx = Math.floor(Math.random() * colorPalette.length);
      const color = colorPalette[colorIdx];
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    sizesRef.current = sizes;
    colorsRef.current = colors;

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        amplitude: { value: 0 },
        pointSizeMultiplier: { value: 1.0 }
      },
      vertexShader: `
        uniform float time;
        uniform float amplitude;
        uniform float pointSizeMultiplier;
        attribute float size;
        attribute vec3 color;
        varying vec3 vColor;
        
        void main() {
          vColor = color;

          float pulse = sin(time + position.x * 0.01) * 0.5 + 0.5;

          vec3 pos = position;
          pos.x += sin(time * 0.5 + position.z * 0.01) * amplitude * 10.0;
          pos.y += cos(time * 0.6 + position.x * 0.01) * amplitude * 10.0;
          
          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = size * pointSizeMultiplier * (300.0 / -mvPosition.z) * (0.5 + pulse * 0.5);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float distance = length(uv);

          float star = pow(1.0 - distance, 10.0) * 2.0;
          float halo = smoothstep(0.4, 0.0, distance);
          
          gl_FragColor = vec4(vColor, star + halo * 0.3);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthTest: false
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
      timeRef.current += 0.016;

      if (isPlaying) {
        analyser.getByteFrequencyData(dataArrayRef.current);
      }
      const dataArray = dataArrayRef.current;

      const bass = dataArray.slice(0, 20).reduce((a, b) => a + b, 0) / 20 / 255;
      const mid = dataArray.slice(20, 100).reduce((a, b) => a + b, 0) / 80 / 255;
      const treble = dataArray.slice(100, 200).reduce((a, b) => a + b, 0) / 100 / 255;
      
      const amplitude = (bass + mid + treble) / 3;
      const bassBoost = bass * 2;

      const material = particlesRef.current!.material as THREE.ShaderMaterial;
      material.uniforms.time.value = timeRef.current;
      material.uniforms.amplitude.value = amplitude;
      material.uniforms.pointSizeMultiplier.value = 1.0 + bassBoost * 3;

      cameraRef.current.position.x = Math.sin(timeRef.current * 0.1) * 1000;
      cameraRef.current.position.z = Math.cos(timeRef.current * 0.1) * 1000;
      cameraRef.current.lookAt(sceneRef.current.position);

      rendererRef.current!.render(sceneRef.current!, cameraRef.current!);
    };

    animate();

    return () => {
      cancelAnimationFrame(animationRef.current);
    };
  }, [isPlaying, analyser]);

  return <div ref={mountRef} className="absolute inset-0 z-0" />;
};