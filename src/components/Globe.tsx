import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { RefObject } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { sunLongitude } from '../time';
import { cameraHalfHeight } from '../layout';
import type { City, ClockItem, ProjectedPin } from '../types';

export interface GlobeHandle { focus: (city: City) => void; reset: () => void; zoom: (direction: number) => void }
interface Props { time: RefObject<number>; clocks: ClockItem[]; onProject: (pins: ProjectedPin[]) => void; height: number }
const RAD = Math.PI / 180;
export function geographicVector(lat: number, lon: number, radius = 2): THREE.Vector3 {
  return new THREE.Vector3(Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD)).multiplyScalar(radius);
}
export const Globe = forwardRef<GlobeHandle, Props>(function Globe(props, ref) {
  const container = useRef<HTMLDivElement>(null);
  const live = useRef(props); live.current = props;
  const commands = useRef<GlobeHandle>({ focus() {}, reset() {}, zoom() {} });
  const [status, setStatus] = useState('loading');
  useImperativeHandle(ref, () => ({ focus: city => commands.current.focus(city), reset: () => commands.current.reset(), zoom: d => commands.current.zoom(d) }), []);
  useEffect(() => {
    const host = container.current!;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); }
    catch { setStatus('unavailable'); return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.setAttribute('aria-label', '드래그로 둘러보는 3D 지구와 지구 주위를 도는 태양');
    renderer.domElement.setAttribute('role', 'img');
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-5, 5, 4, -4, 0.1, 100);
    const defaultPosition = geographicVector(23, 110, 12);
    camera.position.copy(defaultPosition); camera.lookAt(0, 0, 0);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.07;
    controls.enablePan = false; controls.enableZoom = false;
    controls.rotateSpeed = 0.45;
    controls.minPolarAngle = 0.35; controls.maxPolarAngle = Math.PI - 0.35;
    const loader = new THREE.TextureLoader();
    const earthMaterial = new THREE.MeshPhongMaterial({ color: 0x97aec6, shininess: 9, specular: 0x193349, emissive: 0x111b2b, emissiveIntensity: 0.4 });
    const textures: THREE.Texture[] = [];
    let disposed = false, needsRender = true;
    loader.load('/assets/earth-day.jpg', texture => {
      if (disposed) { texture.dispose(); return; }
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      textures.push(texture); earthMaterial.map = texture; earthMaterial.emissiveMap = texture; earthMaterial.needsUpdate = true; needsRender = true; setStatus('ready');
    }, undefined, () => { if (!disposed) setStatus('texture-error'); });
    loader.load('/assets/earth-specular.jpg', texture => {
      if (disposed) { texture.dispose(); return; }
      textures.push(texture); earthMaterial.specularMap = texture; earthMaterial.needsUpdate = true; needsRender = true;
    });
    const globe = new THREE.Mesh(new THREE.SphereGeometry(2, 96, 64), earthMaterial);
    scene.add(globe);
    scene.add(new THREE.AmbientLight(0x84a7d2, 0.30));
    const light = new THREE.DirectionalLight(0xffedda, 2.5); scene.add(light);
    const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(2.038, 64, 48), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vNormal; varying vec3 vPosition; void main() { vNormal=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.0); vPosition=p.xyz; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'varying vec3 vNormal; varying vec3 vPosition; void main(){ float rim=pow(1.0-abs(dot(normalize(vNormal),normalize(-vPosition))),3.0); gl_FragColor=vec4(0.16,0.40,0.68,rim*0.45); }',
    })); scene.add(atmosphere);
    // Thin geographic guides stay fixed to Earth. No axial rotation or seasons.
    const guideMaterial = new THREE.LineBasicMaterial({ color: 0x91b5d0, transparent: true, opacity: 0.075 });
    for (const lat of [-60, -30, 0, 30, 60]) {
      const points = Array.from({ length: 181 }, (_, i) => geographicVector(lat, i * 2, 2.008));
      scene.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), guideMaterial));
    }
    for (let lon = 0; lon < 180; lon += 30) {
      const points = Array.from({ length: 181 }, (_, i) => {
        const angle = i * Math.PI / 90;
        return new THREE.Vector3(Math.cos(angle) * Math.cos(lon * RAD), Math.sin(angle), -Math.cos(angle) * Math.sin(lon * RAD)).multiplyScalar(2.008);
      });
      scene.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points), guideMaterial));
    }
    const orbitRadius = 3.12;
    const orbitPoints = Array.from({ length: 241 }, (_, i) => geographicVector(0, i * 1.5, orbitRadius));
    scene.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(orbitPoints), new THREE.LineBasicMaterial({ color: 0x677789, transparent: true, opacity: 0.30 })));
    const tickPositions: THREE.Vector3[] = [];
    for (let i = 0; i < 96; i++) tickPositions.push(geographicVector(0, i * 3.75, orbitRadius - (i % 4 ? 0.015 : 0.045)), geographicVector(0, i * 3.75, orbitRadius + (i % 4 ? 0.015 : 0.045)));
    scene.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(tickPositions), new THREE.LineBasicMaterial({ color: 0x8394a6, transparent: true, opacity: 0.24 })));
    const sun = new THREE.Group(); scene.add(sun);
    sun.add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff4d3 })));
    const glowCanvas = document.createElement('canvas'); glowCanvas.width = glowCanvas.height = 128;
    const ctx = glowCanvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,238,199,1)'); gradient.addColorStop(0.12, 'rgba(255,218,152,.8)');
    gradient.addColorStop(0.28, 'rgba(251,181,78,.18)'); gradient.addColorStop(1, 'rgba(251,181,78,0)');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
    const glow = new THREE.CanvasTexture(glowCanvas); textures.push(glow);
    const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    sunSprite.scale.setScalar(0.85); sun.add(sunSprite);
    let seed = 871;
    const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const starPositions = new Float32Array(600 * 3);
    for (let i = 0; i < 600; i++) {
      const v = geographicVector(Math.asin(random() * 2 - 1) / RAD, random() * 360, 35);
      starPositions.set([v.x, v.y, v.z], i * 3);
    }
    const starGeometry = new THREE.BufferGeometry(); starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    scene.add(new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0x9bafc5, size: 1.0, transparent: true, opacity: 0.32, sizeAttenuation: false })));
    const pinGroup = new THREE.Group(); scene.add(pinGroup);
    let pinKey = '';
    let targetPosition: THREE.Vector3 | null = null;
    commands.current = {
      focus(city) { targetPosition = geographicVector(Math.max(-40, Math.min(50, city.lat + 4)), city.lon, 12); },
      reset() { targetPosition = defaultPosition.clone(); camera.zoom = 1; camera.updateProjectionMatrix(); },
      zoom(d) { camera.zoom = THREE.MathUtils.clamp(camera.zoom + d * 0.12, 0.8, 1.25); camera.updateProjectionMatrix(); },
    };
    controls.addEventListener('start', () => { targetPosition = null; });
    let width = 0, height = 0;
    const resize = () => {
      width = host.clientWidth; height = host.clientHeight;
      const halfHeight = cameraHalfHeight(width, height);
      camera.top = halfHeight; camera.bottom = -halfHeight;
      camera.left = -halfHeight * width / height; camera.right = halfHeight * width / height;
      camera.updateProjectionMatrix(); renderer.setSize(width, height); needsRender = true;
    };
    const observer = new ResizeObserver(resize); observer.observe(host); resize();
    let frame = 0, lastProject = 0, lastFrame = 0, lastRenderedTime = 0;
    controls.addEventListener('change', () => { needsRender = true; });
    const animate = (now: number) => {
      frame = requestAnimationFrame(animate);
      if (document.hidden || now - lastFrame < 24) return;
      lastFrame = now;
      const { clocks, time, onProject } = live.current;
      const newKey = clocks.map(c => c.city.id).join(',');
      if (pinKey !== newKey) {
        needsRender = true;
        for (const child of [...pinGroup.children]) { pinGroup.remove(child); (child as THREE.Mesh).geometry.dispose(); ((child as THREE.Mesh).material as THREE.Material).dispose(); }
        for (const item of clocks) {
          const pin = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 10), new THREE.MeshBasicMaterial({ color: item.color }));
          pin.position.copy(geographicVector(item.city.lat, item.city.lon, 2.03)); pinGroup.add(pin);
        }
        pinKey = newKey;
      }
      if (targetPosition) {
        const angle = camera.position.angleTo(targetPosition);
        if (angle < 0.003) { camera.position.copy(targetPosition); targetPosition = null; }
        else {
          const quaternion = new THREE.Quaternion().setFromUnitVectors(camera.position.clone().normalize(), targetPosition.clone().normalize());
          camera.position.applyQuaternion(new THREE.Quaternion().slerp(quaternion, 0.055)).setLength(12);
        }
      }
      controls.update();
      sun.position.copy(geographicVector(0, sunLongitude(time.current), orbitRadius));
      light.position.copy(sun.position);
      // When real time is barely changing, spare the GPU. Dragging and playback stay smooth.
      const rendered = needsRender || Math.abs(time.current - lastRenderedTime) > 12000 || now - lastProject > 700;
      if (rendered) {
        renderer.render(scene, camera); needsRender = false; lastRenderedTime = time.current;
      }
      if (rendered && now - lastProject > 45) {
        onProject(clocks.map(item => {
          const world = geographicVector(item.city.lat, item.city.lon, 2.04);
          const visible = world.dot(camera.position) > 0;
          const point = world.project(camera);
          return { id: item.city.id, x: (point.x + 1) * width / 2, y: (1 - point.y) * height / 2, visible, color: item.color };
        })); lastProject = now;
      }
    };
    frame = requestAnimationFrame(animate);
    return () => {
      disposed = true; cancelAnimationFrame(frame); observer.disconnect(); controls.dispose();
      const materials = new Set<THREE.Material>();
      scene.traverse(obj => { const mesh = obj as THREE.Mesh; mesh.geometry?.dispose(); if (mesh.material) (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(m => materials.add(m)); });
      materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose()); renderer.dispose(); host.removeChild(renderer.domElement);
    };
  }, []);
  return <div className="globe" ref={container} style={{ height: props.height }}>
    {status === 'loading' && <span className="globe-status">지구를 불러오는 중</span>}
    {status === 'unavailable' && <div className="globe-error">3D 지구를 표시할 수 없어요.<br />브라우저의 하드웨어 가속을 켜 주세요.<small>도시 검색과 세계 시계는 계속 사용할 수 있습니다.</small></div>}
    {status === 'texture-error' && <span className="globe-status">지구 지도를 불러오지 못했어요. 페이지를 새로고침해 주세요.</span>}
  </div>;
});
