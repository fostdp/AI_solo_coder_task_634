import * as THREE from 'three';
import type { RayPath, ConvergenceZone, ShadowZone } from '../../../shared/types';

export interface Ray3DOptions {
  colorIntensity?: boolean;
  lineWidth?: number;
  tubeGeometry?: boolean;
}

export class RayVisualizer3D {
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private options: Required<Ray3DOptions>;
  private rayObjects: THREE.Object3D[] = [];
  private controls: {
    isDragging: boolean;
    previousMousePosition: { x: number; y: number };
    rotation: { x: number; y: number };
    zoom: number;
  };

  constructor(
    container: HTMLElement,
    options: Ray3DOptions = {}
  ) {
    this.options = {
      colorIntensity: true,
      lineWidth: 2,
      tubeGeometry: false,
      ...options,
    };

    this.controls = {
      isDragging: false,
      previousMousePosition: { x: 0, y: 0 },
      rotation: { x: -0.4, y: 0.5 },
      zoom: 12000,
    };

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050a14);

    this.camera = new THREE.PerspectiveCamera(60, 800 / 600, 1, 100000);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(800, 600);
    this.renderer.setPixelRatio(window.devicePixelRatio);

    container.appendChild(this.renderer.domElement);

    this.setupScene();
    this.setupControls();
    this.animate();
  }

  private setupScene(): void {
    const ambientLight = new THREE.AmbientLight(0x303040, 0.5);
    this.scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5000, 10000, 5000);
    this.scene.add(directionalLight);

    this.createGrid();
    this.updateCamera();
  }

  private createGrid(): void {
    const gridHelper = new THREE.GridHelper(10000, 20, 0x1a3a5c, 0x0a1a2e);
    gridHelper.position.set(5000, 5000, 0);
    this.scene.add(gridHelper);

    const axesHelper = new THREE.AxesHelper(2000);
    axesHelper.position.set(0, 0, 0);
    this.scene.add(axesHelper);

    const seaFloorGeometry = new THREE.PlaneGeometry(10000, 10000);
    const seaFloorMaterial = new THREE.MeshStandardMaterial({
      color: 0x1a3a2e,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
    });
    const seaFloor = new THREE.Mesh(seaFloorGeometry, seaFloorMaterial);
    seaFloor.rotation.x = -Math.PI / 2;
    seaFloor.position.set(5000, 5000, 0);
    this.scene.add(seaFloor);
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
      this.controls.zoom = Math.max(2000, Math.min(20000, this.controls.zoom));
      this.updateCamera();
    });
  }

  private updateCamera(): void {
    const { rotation, zoom } = this.controls;
    
    const x = 5000 + zoom * Math.sin(rotation.y) * Math.cos(rotation.x);
    const y = 2500 - zoom * Math.sin(rotation.x);
    const z = zoom * Math.cos(rotation.y) * Math.cos(rotation.x);

    this.camera.position.set(x, y, z);
    this.camera.lookAt(5000, 2500, 0);
  }

  addSource(depth: number): void {
    const geometry = new THREE.SphereGeometry(150, 32, 32);
    const material = new THREE.MeshStandardMaterial({
      color: 0xff6b35,
      emissive: 0xff6b35,
      emissiveIntensity: 0.8,
    });

    const source = new THREE.Mesh(geometry, material);
    source.position.set(0, depth, 0);
    this.scene.add(source);

    const light = new THREE.PointLight(0xff6b35, 1, 3000);
    light.position.copy(source.position);
    this.scene.add(light);
  }

  addRays(rays: RayPath[], maxRays: number = 50): void {
    this.rayObjects.forEach(obj => {
      this.scene.remove(obj);
      if (obj instanceof THREE.Line) {
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }
    });
    this.rayObjects = [];

    const displayedRays = rays.slice(0, maxRays);

    displayedRays.forEach((ray, index) => {
      const points = ray.points.map(p =>
        new THREE.Vector3(p.x, p.y, (index - displayedRays.length / 2) * 80)
      );

      if (this.options.tubeGeometry && points.length > 2) {
        const curve = new THREE.CatmullRomCurve3(points);
        const tubeGeometry = new THREE.TubeGeometry(curve, 64, 15, 8, false);
        
        const color = this.getIntensityColor(ray.intensity || 1);
        const tubeMaterial = new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.3,
          transparent: true,
          opacity: 0.7,
        });

        const tube = new THREE.Mesh(tubeGeometry, tubeMaterial);
        this.scene.add(tube);
        this.rayObjects.push(tube);
      } else {
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        
        const color = this.options.colorIntensity 
          ? this.getIntensityColor(ray.intensity || 1)
          : new THREE.Color().setHSL(0.5 + (index / maxRays) * 0.3, 1, 0.6);
        
        const material = new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity: 0.8,
        });

        const line = new THREE.Line(geometry, material);
        this.scene.add(line);
        this.rayObjects.push(line);
      }
    });
  }

  private getIntensityColor(intensity: number): THREE.Color {
    const clampedIntensity = Math.max(0, Math.min(1, intensity));
    
    if (clampedIntensity > 0.7) {
      return new THREE.Color(0x00ff88);
    } else if (clampedIntensity > 0.4) {
      return new THREE.Color(0x00ccff);
    } else if (clampedIntensity > 0.2) {
      return new THREE.Color(0xffaa00);
    } else {
      return new THREE.Color(0xff4444);
    }
  }

  addConvergenceZones(zones: { startDistance: number; endDistance: number; depth: number }[]): void {
    zones.forEach(zone => {
      const width = zone.endDistance - zone.startDistance;
      const geometry = new THREE.CylinderGeometry(width / 2, width / 2, 100, 32, 1, true);
      const material = new THREE.MeshBasicMaterial({
        color: 0x00ff88,
        transparent: true,
        opacity: 0.1,
        side: THREE.DoubleSide,
      });

      const cylinder = new THREE.Mesh(geometry, material);
      cylinder.rotation.z = Math.PI / 2;
      cylinder.position.set(
        (zone.startDistance + zone.endDistance) / 2,
        zone.depth,
        0
      );
      this.scene.add(cylinder);
      this.rayObjects.push(cylinder);
    });
  }

  addShadowZones(zones: { startDistance: number; endDistance: number; topDepth: number; bottomDepth: number }[]): void {
    zones.forEach(zone => {
      const width = zone.endDistance - zone.startDistance;
      const height = zone.bottomDepth - zone.topDepth;
      
      const geometry = new THREE.BoxGeometry(width, height, 1000);
      const material = new THREE.MeshBasicMaterial({
        color: 0xff0000,
        transparent: true,
        opacity: 0.1,
      });

      const box = new THREE.Mesh(geometry, material);
      box.position.set(
        (zone.startDistance + zone.endDistance) / 2,
        (zone.topDepth + zone.bottomDepth) / 2,
        0
      );
      this.scene.add(box);
      this.rayObjects.push(box);
    });
  }

  private animate(): void {
    requestAnimationFrame(() => this.animate());
    this.renderer.render(this.scene, this.camera);
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  destroy(): void {
    this.renderer.dispose();
    this.rayObjects.forEach(obj => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      } else if (obj instanceof THREE.Line) {
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }
    });
  }
}
