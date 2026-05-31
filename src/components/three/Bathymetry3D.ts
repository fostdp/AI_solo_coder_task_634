import * as THREE from 'three';
import type { BathymetryPoint, RayPath } from '../../../shared/types';

export interface Bathymetry3DOptions {
  width?: number;
  height?: number;
  depthScale?: number;
  colorScheme?: 'depth' | 'gradient' | 'ocean';
  wireframe?: boolean;
}

export interface Source3DOptions {
  color?: number;
  size?: number;
}

export class Bathymetry3D {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private options: Required<Bathymetry3DOptions>;
  private terrainMesh: THREE.Mesh | null = null;
  private waterSurface: THREE.Mesh | null = null;
  private sourceMesh: THREE.Mesh | null = null;
  private rayLines: THREE.Line[] = [];
  private controls: {
    isDragging: boolean;
    previousMousePosition: { x: number; y: number };
    rotation: { x: number; y: number };
    zoom: number;
  };

  constructor(
    container: HTMLElement,
    options: Bathymetry3DOptions = {}
  ) {
    this.options = {
      width: 800,
      height: 600,
      depthScale: 0.5,
      colorScheme: 'ocean',
      wireframe: false,
      ...options,
    };

    this.controls = {
      isDragging: false,
      previousMousePosition: { x: 0, y: 0 },
      rotation: { x: -0.5, y: 0.3 },
      zoom: 15000,
    };

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a1628);

    this.camera = new THREE.PerspectiveCamera(
      60,
      this.options.width / this.options.height,
      1,
      100000
    );

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(this.options.width, this.options.height);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.shadowMap.enabled = true;

    container.appendChild(this.renderer.domElement);

    this.setupLighting();
    this.setupControls();
    this.animate();
  }

  private setupLighting(): void {
    const ambientLight = new THREE.AmbientLight(0x404050, 0.6);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
    directionalLight.position.set(5000, 8000, 5000);
    directionalLight.castShadow = true;
    this.scene.add(directionalLight);

    const pointLight = new THREE.PointLight(0x4488ff, 0.5, 20000);
    pointLight.position.set(0, 2000, 0);
    this.scene.add(pointLight);
  }

  private setupControls(): void {
    const canvas = this.renderer.domElement;

    canvas.addEventListener('mousedown', (e) => {
      this.controls.isDragging = true;
      this.controls.previousMousePosition = { x: e.clientX, y: e.clientY };
    });

    canvas.addEventListener('mousemove', (e) => {
      if (!this.controls.isDragging) return;

      const deltaX = e.clientX - this.controls.previousMousePosition.x;
      const deltaY = e.clientY - this.controls.previousMousePosition.y;

      this.controls.rotation.y += deltaX * 0.005;
      this.controls.rotation.x += deltaY * 0.005;
      this.controls.rotation.x = Math.max(-Math.PI / 2, Math.min(0, this.controls.rotation.x));

      this.controls.previousMousePosition = { x: e.clientX, y: e.clientY };
      this.updateCamera();
    });

    canvas.addEventListener('mouseup', () => {
      this.controls.isDragging = false;
    });

    canvas.addEventListener('mouseleave', () => {
      this.controls.isDragging = false;
    });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.controls.zoom *= 1 + e.deltaY * 0.001;
      this.controls.zoom = Math.max(3000, Math.min(30000, this.controls.zoom));
      this.updateCamera();
    });

    this.updateCamera();
  }

  private updateCamera(): void {
    const { rotation, zoom } = this.controls;
    
    const x = zoom * Math.sin(rotation.y) * Math.cos(rotation.x);
    const y = -zoom * Math.sin(rotation.x);
    const z = zoom * Math.cos(rotation.y) * Math.cos(rotation.x);

    this.camera.position.set(x, y, z);
    this.camera.lookAt(5000, 2500, 0);
  }

  createTerrain(bathymetry: BathymetryPoint[]): void {
    if (this.terrainMesh) {
      this.scene.remove(this.terrainMesh);
      this.terrainMesh.geometry.dispose();
    }

    const geometry = new THREE.PlaneGeometry(10000, 10000, 50, 50);
    const positions = geometry.attributes.position;

    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i);
      const normalizedX = (x + 5000) / 10000;
      const dist = normalizedX * 10000;
      
      let depth = 2000;
      for (let j = 0; j < bathymetry.length - 1; j++) {
        if (dist >= bathymetry[j].distance && dist <= bathymetry[j + 1].distance) {
          const t = (dist - bathymetry[j].distance) / (bathymetry[j + 1].distance - bathymetry[j].distance);
          depth = bathymetry[j].depth + t * (bathymetry[j + 1].depth - bathymetry[j].depth);
          break;
        }
      }

      const zVariation = Math.sin(x * 0.001) * 100;
      positions.setZ(i, (depth + zVariation) * this.options.depthScale);
    }

    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      wireframe: this.options.wireframe,
      side: THREE.DoubleSide,
    });

    const colors = new Float32Array(positions.count * 3);
    for (let i = 0; i < positions.count; i++) {
      const z = positions.getZ(i);
      const normalizedDepth = z / (5000 * this.options.depthScale);
      
      let color: THREE.Color;
      switch (this.options.colorScheme) {
        case 'depth':
          color = new THREE.Color().setHSL(0.6 - normalizedDepth * 0.3, 0.7, 0.3 + normalizedDepth * 0.2);
          break;
        case 'gradient':
          color = new THREE.Color().setHSL(0.1 + normalizedDepth * 0.3, 0.6, 0.4);
          break;
        case 'ocean':
        default:
          color = new THREE.Color().setHSL(0.55, 0.6 + normalizedDepth * 0.2, 0.2 + normalizedDepth * 0.2);
          break;
      }
      
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }

    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    this.terrainMesh = new THREE.Mesh(geometry, material);
    this.terrainMesh.rotation.x = -Math.PI / 2;
    this.terrainMesh.position.set(5000, 0, 0);
    this.terrainMesh.receiveShadow = true;
    this.scene.add(this.terrainMesh);
  }

  createWaterSurface(): void {
    if (this.waterSurface) {
      this.scene.remove(this.waterSurface);
    }

    const geometry = new THREE.PlaneGeometry(10000, 10000);
    const material = new THREE.MeshStandardMaterial({
      color: 0x1a5f7a,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
    });

    this.waterSurface = new THREE.Mesh(geometry, material);
    this.waterSurface.rotation.x = -Math.PI / 2;
    this.waterSurface.position.set(5000, 0, 0);
    this.scene.add(this.waterSurface);
  }

  createSource(depth: number, options: Source3DOptions = {}): void {
    if (this.sourceMesh) {
      this.scene.remove(this.sourceMesh);
      this.sourceMesh.geometry.dispose();
    }

    const { color = 0xff6b35, size = 100 } = options;

    const geometry = new THREE.SphereGeometry(size, 32, 32);
    const material = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.5,
    });

    this.sourceMesh = new THREE.Mesh(geometry, material);
    this.sourceMesh.position.set(0, depth * this.options.depthScale, 0);
    this.scene.add(this.sourceMesh);

    const pointLight = new THREE.PointLight(color, 1, 2000);
    pointLight.position.copy(this.sourceMesh.position);
    this.scene.add(pointLight);
  }

  addRays(rays: RayPath[], maxRays: number = 30): void {
    this.rayLines.forEach(line => {
      this.scene.remove(line);
      line.geometry.dispose();
    });
    this.rayLines = [];

    const displayedRays = rays.slice(0, maxRays);

    displayedRays.forEach((ray, index) => {
      const points = ray.points.map(p =>
        new THREE.Vector3(
          p.x,
          p.y * this.options.depthScale,
          (index - maxRays / 2) * 50
        )
      );

      const geometry = new THREE.BufferGeometry().setFromPoints(points);
      
      const hue = (index / maxRays) * 0.3 + 0.5;
      const material = new THREE.LineBasicMaterial({
        color: new THREE.Color().setHSL(hue, 1, 0.6),
        transparent: true,
        opacity: 0.8,
      });

      const line = new THREE.Line(geometry, material);
      this.scene.add(line);
      this.rayLines.push(line);
    });
  }

  addTLVolume(tlData: number[][]): void {
    const geometry = new THREE.BoxGeometry(10000, 5000 * this.options.depthScale, 1000);
    const material = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.1,
      vertexColors: true,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(5000, 2500 * this.options.depthScale, 0);
    this.scene.add(mesh);
  }

  private animate(): void {
    requestAnimationFrame(() => this.animate());

    if (this.sourceMesh) {
      this.sourceMesh.rotation.y += 0.01;
    }

    this.renderer.render(this.scene, this.camera);
  }

  resize(width: number, height: number): void {
    this.options.width = width;
    this.options.height = height;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  destroy(): void {
    this.renderer.dispose();
    if (this.terrainMesh) {
      this.terrainMesh.geometry.dispose();
      (this.terrainMesh.material as THREE.Material).dispose();
    }
    if (this.waterSurface) {
      this.waterSurface.geometry.dispose();
      (this.waterSurface.material as THREE.Material).dispose();
    }
    if (this.sourceMesh) {
      this.sourceMesh.geometry.dispose();
      (this.sourceMesh.material as THREE.Material).dispose();
    }
    this.rayLines.forEach(line => {
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    });
  }
}
