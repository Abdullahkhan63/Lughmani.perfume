import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const EDITIONS = [
  {
    id: 'amber',
    name: 'Royal Amber',
    subtitle: 'Saffron • Smoked Amber • Sandalwood',
    liquidColor: 0xd98a1c,
    attenuation: 0xb85d00,
    glowColor: 0xe6b85c,
    swatch: 'linear-gradient(135deg, #F2C96B, #B86B14)'
  },
  {
    id: 'oud',
    name: 'Noir Oud',
    subtitle: 'Cambodian Oud • Black Leather • Incense',
    liquidColor: 0x6e2c0b,
    attenuation: 0x3b1304,
    glowColor: 0xc98842,
    swatch: 'linear-gradient(135deg, #8B4513, #2B1006)'
  },
  {
    id: 'rose',
    name: 'Rose Cristal',
    subtitle: 'Damask Rose • White Musk • Peony',
    liquidColor: 0xd87a8f,
    attenuation: 0xa63c56,
    glowColor: 0xf2a7b8,
    swatch: 'linear-gradient(135deg, #F2B5C4, #A63C56)'
  }
];

function createLabelTexture(editionName) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  // Deep obsidian textured plaque background
  const grad = ctx.createLinearGradient(0, 0, 1024, 1024);
  grad.addColorStop(0, '#141312');
  grad.addColorStop(0.5, '#0B0A0A');
  grad.addColorStop(1, '#171512');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Outer antique gold frame
  ctx.strokeStyle = '#D4AF6A';
  ctx.lineWidth = 10;
  ctx.strokeRect(48, 48, 928, 928);

  // Inner fine gold hairline
  ctx.strokeStyle = 'rgba(212, 175, 106, 0.5)';
  ctx.lineWidth = 3;
  ctx.strokeRect(72, 72, 880, 880);

  // Subtle gold diamond crest at top
  ctx.save();
  ctx.translate(512, 195);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#E6CFA0';
  ctx.fillRect(-14, -14, 28, 28);
  ctx.restore();

  // Brand Name: LUGHMANI
  ctx.fillStyle = '#F5E3B8';
  ctx.font = '600 108px "Cormorant Garamond", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LUGHMANI', 512, 390);

  // Subtitle: PERFUME
  ctx.fillStyle = '#D4AF6A';
  ctx.font = '500 54px "Jost", Arial, sans-serif';
  ctx.fillText('P E R F U M E', 512, 488);

  // Divider line
  ctx.strokeStyle = 'rgba(212, 175, 106, 0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(312, 565);
  ctx.lineTo(712, 565);
  ctx.stroke();

  // Edition Name
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'italic 400 58px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(editionName, 512, 650);

  // Concentration & Volume
  ctx.fillStyle = 'rgba(230, 207, 160, 0.85)';
  ctx.font = '500 32px "Jost", Arial, sans-serif';
  ctx.fillText('EXTRAIT DE PARFUM  •  100 ML', 512, 785);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createOctagonShape(w, d, chamfer) {
  const hw = w / 2;
  const hd = d / 2;
  const c = chamfer;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + c, -hd);
  shape.lineTo(hw - c, -hd);
  shape.lineTo(hw, -hd + c);
  shape.lineTo(hw, hd - c);
  shape.lineTo(hw - c, hd);
  shape.lineTo(-hw + c, hd);
  shape.lineTo(-hw, hd - c);
  shape.lineTo(-hw, -hd + c);
  shape.closePath();
  return shape;
}

export default function PerfumeBottle3D({ compact = false }) {
  const mountRef = useRef(null);
  const [activeEdition, setActiveEdition] = useState(EDITIONS[0]);
  const [isDragging, setIsDragging] = useState(false);

  const liquidMatRef = useRef(null);
  const labelMatRef = useRef(null);
  const underLightRef = useRef(null);

  // Live morph liquid, plaque, and under-glow when switching editions
  useEffect(() => {
    if (liquidMatRef.current) {
      liquidMatRef.current.color.setHex(activeEdition.liquidColor);
      liquidMatRef.current.attenuationColor.setHex(activeEdition.attenuation);
      liquidMatRef.current.needsUpdate = true;
    }
    if (labelMatRef.current) {
      const oldMap = labelMatRef.current.map;
      labelMatRef.current.map = createLabelTexture(activeEdition.name);
      labelMatRef.current.needsUpdate = true;
      if (oldMap) oldMap.dispose();
    }
    if (underLightRef.current) {
      underLightRef.current.color.setHex(activeEdition.glowColor);
    }
  }, [activeEdition]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 500;
    const height = container.clientHeight || 520;

    // 1. Renderer with physically accurate tone mapping
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    container.appendChild(renderer.domElement);

    // 2. Scene & Studio HDR Environment Reflections
    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTexture = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTexture;

    // 3. Camera
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0, 0.35, 7.6);
    camera.lookAt(0, 0.15, 0);

    // 4. Studio Lighting
    const ambient = new THREE.AmbientLight(0xfff5e4, 0.35);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfff2d6, 2.4);
    keyLight.position.set(4.5, 6.5, 5.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0ecff, 1.5);
    rimLight.position.set(-5, 3, -4);
    scene.add(rimLight);

    const goldAccentLight = new THREE.PointLight(activeEdition.glowColor, 3.2, 12);
    goldAccentLight.position.set(0, -1.6, 1.8);
    scene.add(goldAccentLight);
    underLightRef.current = goldAccentLight;

    // 5. Bottle Group (Rotates smoothly in 3D)
    const bottleGroup = new THREE.Group();
    bottleGroup.position.y = -0.15;
    scene.add(bottleGroup);

    // A) Outer Thick Beveled Crystal Glass Body
    const outerShape = createOctagonShape(2.15, 1.18, 0.24);
    const outerGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: 2.35,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.1,
      bevelSegments: 5
    });
    outerGeo.rotateX(-Math.PI / 2);
    outerGeo.translate(0, -1.15, 0);

    const glassMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.02,
      roughness: 0.04,
      transmission: 0.93,
      ior: 1.54,
      thickness: 1.35,
      reflectivity: 0.95,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.8
    });
    const outerBottle = new THREE.Mesh(outerGeo, glassMaterial);
    bottleGroup.add(outerBottle);

    // B) Heavy Solid Crystal Base Slab (for authentic weight)
    const baseShape = createOctagonShape(2.18, 1.2, 0.24);
    const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.26,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 4
    });
    baseGeo.rotateX(-Math.PI / 2);
    baseGeo.translate(0, -1.36, 0);

    const heavyGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff8eb,
      metalness: 0.05,
      roughness: 0.05,
      transmission: 0.88,
      ior: 1.58,
      thickness: 1.8,
      clearcoat: 1.0,
      envMapIntensity: 2.0
    });
    const crystalBase = new THREE.Mesh(baseGeo, heavyGlassMat);
    bottleGroup.add(crystalBase);

    // C) Luminous Perfume Liquid Inside
    const liquidShape = createOctagonShape(1.88, 0.94, 0.19);
    const liquidGeo = new THREE.ExtrudeGeometry(liquidShape, {
      depth: 1.88,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 3
    });
    liquidGeo.rotateX(-Math.PI / 2);
    liquidGeo.translate(0, -0.96, 0);

    const liquidMaterial = new THREE.MeshPhysicalMaterial({
      color: activeEdition.liquidColor,
      metalness: 0.05,
      roughness: 0.08,
      transmission: 0.58,
      ior: 1.36,
      thickness: 1.1,
      attenuationColor: new THREE.Color(activeEdition.attenuation),
      attenuationDistance: 1.2,
      clearcoat: 0.6,
      envMapIntensity: 1.4
    });
    liquidMatRef.current = liquidMaterial;
    const liquidMesh = new THREE.Mesh(liquidGeo, liquidMaterial);
    bottleGroup.add(liquidMesh);

    // D) Curved Translucent Glass Dip Tube Inside Bottle
    const tubeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.35, 0),
      new THREE.Vector3(0.03, 0.3, 0.02),
      new THREE.Vector3(0.18, -0.55, 0.06),
      new THREE.Vector3(0.42, -0.92, 0.12)
    ]);
    const tubeGeo = new THREE.TubeGeometry(tubeCurve, 24, 0.032, 12, false);
    const tubeMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transmission: 0.85,
      roughness: 0.12,
      ior: 1.48,
      transparent: true,
      opacity: 0.65
    });
    const dipTube = new THREE.Mesh(tubeGeo, tubeMat);
    bottleGroup.add(dipTube);

    // E) Metallic Brushed-Gold Materials
    const brushedGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xd8b263,
      metalness: 0.96,
      roughness: 0.18,
      clearcoat: 0.45,
      clearcoatRoughness: 0.12,
      envMapIntensity: 2.0
    });

    const obsidianCapMat = new THREE.MeshPhysicalMaterial({
      color: 0x111111,
      metalness: 0.45,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.8
    });

    // F) Stepped Gold Atomizer Collar & Neck
    const shoulderPlateGeo = new THREE.CylinderGeometry(0.46, 0.56, 0.16, 32);
    const shoulderPlate = new THREE.Mesh(shoulderPlateGeo, brushedGoldMat);
    shoulderPlate.position.y = 1.38;
    bottleGroup.add(shoulderPlate);

    const neckGeo = new THREE.CylinderGeometry(0.32, 0.35, 0.34, 32);
    const neckMesh = new THREE.Mesh(neckGeo, brushedGoldMat);
    neckMesh.position.y = 1.62;
    bottleGroup.add(neckMesh);

    // Fine ribbed gold ring
    const ringGeo = new THREE.TorusGeometry(0.355, 0.028, 16, 48);
    ringGeo.rotateX(Math.PI / 2);
    const collarRing = new THREE.Mesh(ringGeo, brushedGoldMat);
    collarRing.position.y = 1.49;
    bottleGroup.add(collarRing);

    // G) Heavy Sculpted Octagonal Magnetic Cap (Obsidian + Gold Crown)
    const capShape = createOctagonShape(1.1, 0.86, 0.16);
    const capGeo = new THREE.ExtrudeGeometry(capShape, {
      depth: 0.82,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelSegments: 4
    });
    capGeo.rotateX(-Math.PI / 2);
    capGeo.translate(0, 1.76, 0);
    const capMesh = new THREE.Mesh(capGeo, obsidianCapMat);
    bottleGroup.add(capMesh);

    // Gold inlay band around cap base
    const capBandShape = createOctagonShape(1.14, 0.9, 0.16);
    const capBandGeo = new THREE.ExtrudeGeometry(capBandShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2
    });
    capBandGeo.rotateX(-Math.PI / 2);
    capBandGeo.translate(0, 1.76, 0);
    const capBand = new THREE.Mesh(capBandGeo, brushedGoldMat);
    bottleGroup.add(capBand);

    // Gold top medallion on cap
    const capTopGeo = new THREE.CylinderGeometry(0.28, 0.3, 0.04, 32);
    const capTop = new THREE.Mesh(capTopGeo, brushedGoldMat);
    capTop.position.y = 2.65;
    bottleGroup.add(capTop);

    // H) Embossed Front Plaque ("LUGHMANI PERFUME")
    const labelTexture = createLabelTexture(activeEdition.name);
    const labelMat = new THREE.MeshPhysicalMaterial({
      map: labelTexture,
      roughness: 0.25,
      metalness: 0.3,
      clearcoat: 0.6,
      clearcoatRoughness: 0.12
    });
    labelMatRef.current = labelMat;

    const plaqueGeo = new THREE.BoxGeometry(1.38, 1.38, 0.03);
    const plaqueMaterials = [
      brushedGoldMat,
      brushedGoldMat,
      brushedGoldMat,
      brushedGoldMat,
      labelMat,
      obsidianCapMat
    ];
    const plaqueMesh = new THREE.Mesh(plaqueGeo, plaqueMaterials);
    plaqueMesh.position.set(0, 0.05, 0.695);
    bottleGroup.add(plaqueMesh);

    // I) Reflective Obsidian Pedestal Disc
    const pedestalGeo = new THREE.CylinderGeometry(1.75, 1.9, 0.14, 64);
    const pedestalMat = new THREE.MeshPhysicalMaterial({
      color: 0x0d0c0c,
      metalness: 0.6,
      roughness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -1.68;
    scene.add(pedestal);

    const pedestalRimGeo = new THREE.TorusGeometry(1.76, 0.014, 16, 64);
    pedestalRimGeo.rotateX(Math.PI / 2);
    const pedestalRim = new THREE.Mesh(pedestalRimGeo, brushedGoldMat);
    pedestalRim.position.y = -1.61;
    scene.add(pedestalRim);

    // J) 3D Orbiting Golden Mist Particles
    const particleCount = 85;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const radius = 1.7 + Math.random() * 1.9;
      const theta = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.45) * 4.2;
      positions[i * 3] = Math.cos(theta) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(theta) * radius;
    }
    const particlesGeo = new THREE.BufferGeometry();
    particlesGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particlesMat = new THREE.PointsMaterial({
      color: 0xe6cfa0,
      size: 0.045,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const particles = new THREE.Points(particlesGeo, particlesMat);
    scene.add(particles);

    // 6. Interactive 360° Drag-to-Rotate with Smooth Inertia
    let dragging = false;
    let prevX = 0;
    let prevY = 0;
    let targetRotY = -0.35;
    let targetRotX = 0.08;
    let currentRotY = -0.35;
    let currentRotX = 0.08;

    const onPointerDown = (e) => {
      dragging = true;
      setIsDragging(true);
      prevX = e.clientX;
      prevY = e.clientY;
    };

    const onPointerMove = (e) => {
      if (!dragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      targetRotY += dx * 0.011;
      targetRotX = Math.max(-0.5, Math.min(0.55, targetRotX + dy * 0.008));
      prevX = e.clientX;
      prevY = e.clientY;
    };

    const onPointerUp = () => {
      dragging = false;
      setIsDragging(false);
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // 7. Animation Loop (60fps)
    let animId;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      if (!dragging) {
        targetRotY += 0.0045;
      }

      currentRotY += (targetRotY - currentRotY) * 0.08;
      currentRotX += (targetRotX - currentRotX) * 0.08;

      bottleGroup.rotation.y = currentRotY;
      bottleGroup.rotation.x = currentRotX;
      // Subtle weightless luxury hover
      bottleGroup.position.y = -0.12 + Math.sin(t * 1.4) * 0.06;

      // Orbit golden mist
      particles.rotation.y = t * 0.12;
      particles.position.y = Math.sin(t * 0.8) * 0.08;

      renderer.render(scene, camera);
    };
    animate();

    // 8. Responsive Resize
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 500;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('resize', handleResize);
      pmremGenerator.dispose();
      roomEnv.dispose();
      envTexture.dispose();
      renderer.dispose();
      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
    };
  }, []);

  return (
    <div className={`atelier-3d-wrapper ${compact ? 'compact' : ''}`}>
      <div
        ref={mountRef}
        className={`atelier-3d-canvas ${isDragging ? 'dragging' : ''}`}
        title="Drag to rotate 360°"
      />
      <div className="atelier-3d-hint">
        <span>↻ Drag to Rotate 360°</span>
      </div>

      {/* Live 3D Bottle Edition Switcher */}
      <div className="atelier-3d-controls">
        <div className="atelier-3d-edition-info">
          <span className="gucci-kicker" style={{ marginBottom: '4px' }}>INTERACTIVE 3D FLACON</span>
          <h3 className="atelier-3d-edition-name">{activeEdition.name}</h3>
          <p className="atelier-3d-edition-notes">{activeEdition.subtitle}</p>
        </div>

        <div className="atelier-3d-swatches">
          {EDITIONS.map((ed) => (
            <button
              key={ed.id}
              type="button"
              className={`atelier-3d-swatch-btn ${activeEdition.id === ed.id ? 'active' : ''}`}
              onClick={() => setActiveEdition(ed)}
            >
              <span className="swatch-dot" style={{ background: ed.swatch }} />
              <span>{ed.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

