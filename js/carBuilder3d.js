/**
 * VELOCE MOTORS 3D - Construtor Paramétrico Automotivo em Escala Real (1 unid. = 1 metro)
 * Gera modelos 3D detalhados por categoria (Supercar, Fastback EV, Sport Sedan, SUV, Coupé SUV, Picape, Hot Hatch)
 * com pintura metálica Clearcoat, portas articuladas, interior completo, faróis funcionais e rodas multi-raios.
 */

window.VeloceCarBuilder = (function () {
  let cachedShadowTex = null;
  let cachedCarbonTex = null;
  let cachedPlateCache = {};

  /**
   * Cria textura suave de sombra de contato sob o chassi (Ambient Occlusion no piso)
   */
  function getContactShadowTexture() {
    if (cachedShadowTex || typeof THREE === 'undefined') return cachedShadowTex;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(128, 64, 14, 128, 64, 120);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.88)');
    grad.addColorStop(0.58, 'rgba(0, 0, 0, 0.52)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);
    cachedShadowTex = new THREE.CanvasTexture(canvas);
    return cachedShadowTex;
  }

  /**
   * Cria textura sutil de fibra de carbono para spoilers, tetos esportivos e difusores
   */
  function getCarbonTexture() {
    if (cachedCarbonTex || typeof THREE === 'undefined') return cachedCarbonTex;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#15181e';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#252a34';
    for (let y = 0; y < 64; y += 8) {
      for (let x = 0; x < 64; x += 8) {
        if (((x + y) / 8) % 2 === 0) {
          ctx.fillRect(x, y, 6, 4);
        } else {
          ctx.fillRect(x + 2, y + 4, 6, 4);
        }
      }
    }
    cachedCarbonTex = new THREE.CanvasTexture(canvas);
    cachedCarbonTex.wrapS = THREE.RepeatWrapping;
    cachedCarbonTex.wrapT = THREE.RepeatWrapping;
    cachedCarbonTex.repeat.set(14, 14);
    return cachedCarbonTex;
  }

  /**
   * Gera placa automotiva Mercosul estilizada com o nome do modelo
   */
  function getPlateTexture(label) {
    const key = label || 'VELOCE';
    if (cachedPlateCache[key] || typeof THREE === 'undefined') return cachedPlateCache[key];
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 256, 16);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BRASIL • VELOCE 3D', 128, 12);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(key.substring(0, 9).toUpperCase(), 128, 48);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 60);

    const tex = new THREE.CanvasTexture(canvas);
    cachedPlateCache[key] = tex;
    return tex;
  }

  /**
   * Cria Mapa de Ambiente Procedural de Estúdio (Softboxes + Luzes de Recorte)
   * Proporciona reflexos automotivos realistas na pintura metálica sem arquivos externos .hdr
   */
  function createStudioEnvironment(renderer, mode) {
    if (typeof THREE === 'undefined' || !THREE.PMREMGenerator) return null;
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    const isLight = mode === 'light';
    const isCyber = mode === 'cyber';
    envScene.background = new THREE.Color(isLight ? 0xdbe4f0 : isCyber ? 0x070614 : 0x0b0f19);

    const addLightPanel = (color, w, h, pos, lookAt) => {
      const mat = new THREE.MeshBasicMaterial({ color: color, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
      envScene.add(mesh);
    };

    // Softbox superior principal (reflexo longitudinal no capô e teto)
    addLightPanel(isLight ? 0xffffff : 0xf1f5f9, 18, 5, [0, 9, 0], [0, 0, 0]);
    // Softboxes laterais para destacar linha de cintura das portas
    addLightPanel(isCyber ? 0x22d3ee : 0xcbd5e1, 16, 2.6, [0, 3.5, 9], [0, 1, 0]);
    addLightPanel(isCyber ? 0xe879f9 : 0x93c5fd, 16, 2.6, [0, 3.5, -9], [0, 1, 0]);
    // Luzes frontal e traseira
    addLightPanel(isLight ? 0xffffff : 0xe2e8f0, 10, 3.5, [11, 4, 0], [0, 1, 0]);
    addLightPanel(isCyber ? 0x38bdf8 : 0x64748b, 10, 3.0, [-11, 4, 0], [0, 1, 0]);

    const envRT = pmrem.fromScene(envScene, 0.035);
    pmrem.dispose();
    return envRT.texture;
  }

  /**
   * Retorna parâmetros de design por arquétipo de carroceria
   */
  function getArchetypeProfile(bodyType) {
    switch (bodyType) {
      case 'supercar':
        return {
          groundClearance: 0.115,
          wheelRadius: 0.345,
          tireWidth: 0.275,
          noseHeight: 0.40,
          hoodCowlHeight: 0.72,
          rearBeltHeight: 0.80,
          cabinTaper: 0.78,
          roofFrontXRatio: 0.06,
          roofRearXRatio: -0.26,
          hasRearWing: true,
          exhaustCount: 4,
          grilleStyle: 'supercar'
        };
      case 'fastback_sedan':
        return {
          groundClearance: 0.145,
          wheelRadius: 0.355,
          tireWidth: 0.245,
          noseHeight: 0.50,
          hoodCowlHeight: 0.82,
          rearBeltHeight: 0.90,
          cabinTaper: 0.82,
          roofFrontXRatio: 0.10,
          roofRearXRatio: -0.28,
          hasLipSpoiler: true,
          exhaustCount: 0,
          grilleStyle: 'ev_aero'
        };
      case 'sport_sedan':
        return {
          groundClearance: 0.135,
          wheelRadius: 0.350,
          tireWidth: 0.265,
          noseHeight: 0.54,
          hoodCowlHeight: 0.84,
          rearBeltHeight: 0.90,
          cabinTaper: 0.83,
          roofFrontXRatio: 0.10,
          roofRearXRatio: -0.22,
          hasLipSpoiler: true,
          carbonRoof: true,
          exhaustCount: 4,
          grilleStyle: 'twin_kidney'
        };
      case 'pickup':
        return {
          groundClearance: 0.265,
          wheelRadius: 0.425,
          tireWidth: 0.295,
          noseHeight: 0.98,
          hoodCowlHeight: 1.22,
          rearBeltHeight: 1.20,
          cabinTaper: 0.86,
          roofFrontXRatio: 0.12,
          roofRearXRatio: -0.07,
          isPickup: true,
          offroadTires: true,
          exhaustCount: 2,
          grilleStyle: 'raptor'
        };
      case 'coupe_suv':
        return {
          groundClearance: 0.205,
          wheelRadius: 0.395,
          tireWidth: 0.275,
          noseHeight: 0.78,
          hoodCowlHeight: 1.06,
          rearBeltHeight: 1.12,
          cabinTaper: 0.83,
          roofFrontXRatio: 0.10,
          roofRearXRatio: -0.27,
          hasLipSpoiler: true,
          suvCladding: true,
          exhaustCount: 4,
          grilleStyle: 'wide_luxury'
        };
      case 'suv':
        return {
          groundClearance: 0.210,
          wheelRadius: 0.385,
          tireWidth: 0.245,
          noseHeight: 0.80,
          hoodCowlHeight: 1.07,
          rearBeltHeight: 1.10,
          cabinTaper: 0.85,
          roofFrontXRatio: 0.11,
          roofRearXRatio: -0.37,
          hasRoofRails: true,
          suvCladding: true,
          exhaustCount: 2,
          grilleStyle: 'suv_bars'
        };
      case 'hot_hatch':
      default:
        return {
          groundClearance: 0.135,
          wheelRadius: 0.335,
          tireWidth: 0.235,
          noseHeight: 0.54,
          hoodCowlHeight: 0.83,
          rearBeltHeight: 0.89,
          cabinTaper: 0.83,
          roofFrontXRatio: 0.11,
          roofRearXRatio: -0.35,
          hasRoofSpoiler: true,
          exhaustCount: 2,
          grilleStyle: 'gti_honeycomb'
        };
    }
  }

  /**
   * Constrói uma roda automotiva multi-raios detalhada com pneu arredondado,
   * disco de freio ventilado e pinça de freio fixa no cubo.
   */
  function createDetailedWheel(radius, width, isRightSide, wheelMat, brakeMat, caliperMat, offroadTires) {
    const wheelRoot = new THREE.Group(); // Grupo fixo (contém disco/pinça)
    const spinGroup = new THREE.Group(); // Grupo giratório (pneu + aro + raios)
    wheelRoot.add(spinGroup);

    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x16181d,
      roughness: offroadTires ? 0.88 : 0.76,
      metalness: 0.08
    });

    const rimRadius = radius * (offroadTires ? 0.58 : 0.68);
    const tireTube = (radius - rimRadius) * 0.55;

    // Banda de rodagem principal do pneu
    const treadGeo = new THREE.CylinderGeometry(radius, radius, width * 0.82, 36, 1, false);
    treadGeo.rotateX(Math.PI / 2);
    const treadMesh = new THREE.Mesh(treadGeo, tireMat);
    spinGroup.add(treadMesh);

    // Ombros arredondados do pneu (Torus em ambos os lados)
    const shoulderGeo = new THREE.TorusGeometry(radius - tireTube * 0.82, tireTube * 0.85, 14, 36);
    const shoulderOuter = new THREE.Mesh(shoulderGeo, tireMat);
    shoulderOuter.position.z = (width * 0.36);
    spinGroup.add(shoulderOuter);

    const shoulderInner = new THREE.Mesh(shoulderGeo, tireMat);
    shoulderInner.position.z = -(width * 0.36);
    spinGroup.add(shoulderInner);

    // Cravos Off-road para Picape (Ranger Raptor)
    if (offroadTires) {
      const lugGeo = new THREE.BoxGeometry(0.032, 0.018, width * 0.86);
      for (let i = 0; i < 20; i++) {
        const ang = (i / 20) * Math.PI * 2;
        const lug = new THREE.Mesh(lugGeo, tireMat);
        lug.position.set(Math.cos(ang) * (radius + 0.004), Math.sin(ang) * (radius + 0.004), 0);
        lug.rotation.z = ang;
        spinGroup.add(lug);
      }
    }

    // Barril interno da roda de liga leve
    const barrelGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, width * 0.78, 32, 1, true);
    barrelGeo.rotateX(Math.PI / 2);
    const barrel = new THREE.Mesh(barrelGeo, wheelMat);
    spinGroup.add(barrel);

    // Anel externo do aro (Lip)
    const faceZ = isRightSide ? width * 0.35 : -width * 0.35;
    const lipGeo = new THREE.TorusGeometry(rimRadius * 0.96, 0.016, 12, 32);
    const lip = new THREE.Mesh(lipGeo, wheelMat);
    lip.position.z = faceZ;
    spinGroup.add(lip);

    // 5 Pares de raios duplos (10 raios esportivos em Y/paralelos)
    const spokeLength = rimRadius * 0.88;
    const spokeGeo = new THREE.BoxGeometry(0.018, spokeLength, 0.022);
    for (let i = 0; i < 5; i++) {
      const baseAngle = (i / 5) * Math.PI * 2;
      [-0.11, 0.11].forEach((offset) => {
        const ang = baseAngle + offset;
        const spoke = new THREE.Mesh(spokeGeo, wheelMat);
        spoke.position.set(
          Math.cos(ang) * (spokeLength * 0.48),
          Math.sin(ang) * (spokeLength * 0.48),
          faceZ * 0.88
        );
        spoke.rotation.z = ang - Math.PI / 2;
        spinGroup.add(spoke);
      });
    }

    // Cubo central da roda + porca central esportiva
    const hubGeo = new THREE.CylinderGeometry(rimRadius * 0.23, rimRadius * 0.25, 0.045, 24);
    hubGeo.rotateX(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, wheelMat);
    hub.position.z = faceZ * 0.90;
    spinGroup.add(hub);

    const centerCapMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.8 });
    const capGeo = new THREE.CylinderGeometry(rimRadius * 0.13, rimRadius * 0.13, 0.052, 20);
    capGeo.rotateX(Math.PI / 2);
    const cap = new THREE.Mesh(capGeo, centerCapMat);
    cap.position.z = faceZ * 0.92;
    spinGroup.add(cap);

    // Disco de freio metálico (no grupo fixo / interno)
    const discRadius = rimRadius * 0.78;
    const discGeo = new THREE.CylinderGeometry(discRadius, discRadius, 0.024, 28);
    discGeo.rotateX(Math.PI / 2);
    const disc = new THREE.Mesh(discGeo, brakeMat);
    disc.position.z = faceZ * 0.35;
    wheelRoot.add(disc);

    // Pinça de freio esportiva colorida (fixa, não gira com a roda!)
    const caliperGeo = new THREE.BoxGeometry(discRadius * 0.42, discRadius * 0.68, 0.068);
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(-discRadius * 0.62, discRadius * 0.24, faceZ * 0.38);
    caliper.rotation.z = -0.35;
    wheelRoot.add(caliper);

    return { root: wheelRoot, spinGroup: spinGroup };
  }

  /**
   * Constrói um veículo 3D completo em escala real (1 unidade = 1 metro)
   */
  function buildVehicle3D(vehicle, config) {
    const opts = config || {};
    const group = new THREE.Group();
    group.name = vehicle.id;

    const specs = vehicle.specs;
    const prof = getArchetypeProfile(vehicle.bodyType);

    // Dimensões reais em metros
    const L = specs.lengthMm / 1000;
    const W = specs.widthMm / 1000;
    const H = specs.heightMm / 1000;
    const WB = specs.wheelbaseMm / 1000;
    const hL = L / 2;
    const hW = W / 2;

    const wheelR = prof.wheelRadius;
    const archR = wheelR + 0.042;
    const groundY = prof.groundClearance;
    const frontAxleX = WB * 0.51;
    const rearAxleX = -WB * 0.49;

    // Cores iniciais
    const colorObj =
      (window.VELOCE_DATA && window.VELOCE_DATA.paintColors.find((c) => c.id === (opts.colorId || vehicle.defaultColor))) ||
      { hex: '#dc2626', metalness: 0.75, roughness: 0.16 };

    const wheelObj =
      (window.VELOCE_DATA && window.VELOCE_DATA.wheelFinishes.find((w) => w.id === (opts.wheelId || vehicle.defaultWheel))) ||
      { hex: '#cbd5e1', metalness: 0.9, roughness: 0.18 };

    // Materiais principais
    const bodyPaintMat = new THREE.MeshPhysicalMaterial
      ? new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(colorObj.hex),
          metalness: colorObj.metalness,
          roughness: colorObj.roughness,
          clearcoat: 1.0,
          clearcoatRoughness: 0.07,
          reflectivity: 0.95
        })
      : new THREE.MeshStandardMaterial({
          color: new THREE.Color(colorObj.hex),
          metalness: colorObj.metalness,
          roughness: colorObj.roughness
        });

    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x14171f,
      roughness: 0.42,
      metalness: 0.45
    });

    const carbonMat = new THREE.MeshStandardMaterial({
      color: 0x222630,
      map: getCarbonTexture(),
      roughness: 0.26,
      metalness: 0.60
    });

    const glassMat = new THREE.MeshPhysicalMaterial
      ? new THREE.MeshPhysicalMaterial({
          color: 0x0b1320,
          metalness: 0.15,
          roughness: 0.06,
          transparent: true,
          opacity: 0.74,
          clearcoat: 1.0
        })
      : new THREE.MeshStandardMaterial({
          color: 0x0b1320,
          roughness: 0.1,
          metalness: 0.7,
          transparent: true,
          opacity: 0.76
        });

    const wheelAlloyMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(wheelObj.hex),
      metalness: wheelObj.metalness,
      roughness: wheelObj.roughness
    });

    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.95,
      roughness: 0.12
    });

    const brakeDiscMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.85,
      roughness: 0.32
    });

    const caliperMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(vehicle.caliperColor || '#dc2626'),
      metalness: 0.45,
      roughness: 0.25
    });

    const headlightGlowMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: new THREE.Color(0xdbeafe),
      emissiveIntensity: 0.85,
      roughness: 0.1
    });

    const taillightGlowMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: new THREE.Color(0xdc2626),
      emissiveIntensity: 0.9,
      roughness: 0.15
    });

    const interiorLeatherMat = new THREE.MeshStandardMaterial({
      color: 0x1e222d,
      roughness: 0.65,
      metalness: 0.1
    });

    const interiorAccentMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.5,
      metalness: 0.25
    });

    // Sombra de contato suave no chão
    const shadowTex = getContactShadowTexture();
    if (shadowTex) {
      const shadowPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(L * 1.14, W * 1.28),
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.85
        })
      );
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = 0.004;
      group.add(shadowPlane);
    }

    // Coordenadas estruturais de portas e carroceria
    const bevel = 0.045;
    const bodyCoreDepth = W - bevel * 2;
    const doorFrontX = frontAxleX - archR - 0.04;
    const doorRearX = Math.max(rearAxleX + archR + 0.04, doorFrontX - 1.06);
    const sillTopY = groundY + 0.14;
    const cowlY = prof.hoodCowlHeight;
    const rearBeltY = prof.rearBeltHeight;
    const noseY = prof.noseHeight;

    // Ângulo de interseção do arco de roda com o assoalho (groundY)
    const clampedSin = Math.max(-0.92, Math.min(0.85, (groundY - wheelR) / archR));
    const archStartAlpha = Math.asin(clampedSin);

    // =========================================================================
    // 1. SEÇÃO FRONTAL (Para-lamas Dianteiros + Capô Esculpido + Arco Dianteiro)
    // =========================================================================
    const frontShape = new THREE.Shape();
    frontShape.moveTo(doorFrontX, groundY);
    const fArchRearX = frontAxleX + archR * Math.cos(Math.PI - archStartAlpha);
    frontShape.lineTo(fArchRearX, groundY);

    // Arco da roda dianteira contínuo
    const arcSteps = 20;
    for (let i = 0; i <= arcSteps; i++) {
      const t = i / arcSteps;
      const ang = (Math.PI - archStartAlpha) * (1 - t) + archStartAlpha * t;
      frontShape.lineTo(frontAxleX + Math.cos(ang) * archR, wheelR + Math.sin(ang) * archR);
    }

    // Bico / Splitter frontal -> Faróis -> Curva aerodinâmica do capô
    frontShape.lineTo(hL - 0.08, groundY + 0.02);
    frontShape.quadraticCurveTo(hL + 0.01, groundY + 0.12, hL, noseY);
    frontShape.bezierCurveTo(
      hL - 0.04,
      noseY + (cowlY - noseY) * 0.58,
      frontAxleX + 0.18,
      cowlY - 0.03,
      doorFrontX,
      cowlY
    );
    frontShape.lineTo(doorFrontX, groundY);

    const frontGeo = new THREE.ExtrudeGeometry(frontShape, {
      depth: bodyCoreDepth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel * 0.85,
      bevelSegments: 5,
      curveSegments: 20
    });
    frontGeo.translate(0, 0, -bodyCoreDepth / 2);
    const frontMesh = new THREE.Mesh(frontGeo, bodyPaintMat);
    frontMesh.castShadow = true;
    frontMesh.receiveShadow = true;
    group.add(frontMesh);

    // =========================================================================
    // 2. ASSOALHO CENTRAL & SOLEIRAS (Deixa o vão das portas aberto p/ cabine!)
    // =========================================================================
    const sillShape = new THREE.Shape();
    sillShape.moveTo(doorRearX - 0.03, groundY);
    sillShape.lineTo(doorFrontX + 0.03, groundY);
    sillShape.lineTo(doorFrontX + 0.03, sillTopY);
    sillShape.lineTo(doorRearX - 0.03, sillTopY);
    sillShape.closePath();

    const sillGeo = new THREE.ExtrudeGeometry(sillShape, {
      depth: bodyCoreDepth,
      bevelEnabled: true,
      bevelThickness: bevel * 0.8,
      bevelSize: bevel * 0.5,
      bevelSegments: 3
    });
    sillGeo.translate(0, 0, -bodyCoreDepth / 2);
    const sillMesh = new THREE.Mesh(sillGeo, bodyPaintMat);
    sillMesh.castShadow = true;
    group.add(sillMesh);

    // Saias laterais esportivas escuras
    [-1, 1].forEach((side) => {
      const skirt = new THREE.Mesh(
        new THREE.BoxGeometry(doorFrontX - doorRearX + 0.24, 0.045, 0.05),
         prof.suvCladding ? darkTrimMat : carbonMat
      );
      skirt.position.set((doorFrontX + doorRearX) / 2, groundY + 0.025, side * (hW - 0.01));
      group.add(skirt);
    });

    // =========================================================================
    // 3. SEÇÃO TRASEIRA (Para-lamas Traseiros + Porta-Malas / Caçamba Picape)
    // =========================================================================
    const rearShape = new THREE.Shape();
    rearShape.moveTo(-hL + 0.09, groundY + 0.06);
    const rArchRearX = rearAxleX + archR * Math.cos(Math.PI - archStartAlpha);
    rearShape.lineTo(rArchRearX, groundY);

    for (let i = 0; i <= arcSteps; i++) {
      const t = i / arcSteps;
      const ang = (Math.PI - archStartAlpha) * (1 - t) + archStartAlpha * t;
      rearShape.lineTo(rearAxleX + Math.cos(ang) * archR, wheelR + Math.sin(ang) * archR);
    }

    rearShape.lineTo(doorRearX, groundY);
    rearShape.lineTo(doorRearX, cowlY + (rearBeltY - cowlY) * 0.35);

    if (prof.isPickup) {
      // Caçamba reta e musculosa de Picape
      rearShape.lineTo(rearAxleX + 0.35, rearBeltY);
      rearShape.lineTo(-hL + 0.04, rearBeltY - 0.02);
      rearShape.quadraticCurveTo(-hL - 0.01, rearBeltY - 0.08, -hL, groundY + 0.18);
    } else {
      // Quadril musculoso ("haunch") sobre a roda traseira
      rearShape.bezierCurveTo(
        rearAxleX + 0.35,
        rearBeltY + 0.04,
        -hL + 0.35,
        rearBeltY + 0.02,
        -hL + 0.04,
        rearBeltY - 0.06
      );
      rearShape.quadraticCurveTo(-hL - 0.02, (rearBeltY + groundY) * 0.52, -hL + 0.09, groundY + 0.06);
    }

    const rearGeo = new THREE.ExtrudeGeometry(rearShape, {
      depth: bodyCoreDepth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel * 0.85,
      bevelSegments: 5,
      curveSegments: 20
    });
    rearGeo.translate(0, 0, -bodyCoreDepth / 2);
    const rearMesh = new THREE.Mesh(rearGeo, bodyPaintMat);
    rearMesh.castShadow = true;
    rearMesh.receiveShadow = true;
    group.add(rearMesh);

    // Detalhe de caçamba aberta e Santantônio para Picape (Ranger Raptor)
    if (prof.isPickup) {
      const bedLen = Math.abs(-hL + 0.14 - (doorRearX - 0.25));
      const bedCenterX = (-hL + 0.14 + (doorRearX - 0.25)) / 2;
      const bedLiner = new THREE.Mesh(
        new THREE.BoxGeometry(bedLen, 0.06, W * 0.82),
        darkTrimMat
      );
      bedLiner.position.set(bedCenterX, rearBeltY - 0.01, 0);
      group.add(bedLiner);

      // Santantônio Esportivo (Sport Bar)
      [-1, 1].forEach((side) => {
        const barGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.72, 12);
        const bar = new THREE.Mesh(barGeo, darkTrimMat);
        bar.position.set(doorRearX - 0.38, rearBeltY + 0.22, side * (W * 0.37));
        bar.rotation.z = 0.62;
        group.add(bar);
      });
      const topCrossBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.10, 0.045, W * 0.78),
        darkTrimMat
      );
      topCrossBar.position.set(doorRearX - 0.16, H - 0.02, 0);
      group.add(topCrossBar);
    }

    // Molduras de caixa de roda (fender flares) para SUVs e Picape
    if (prof.suvCladding || prof.isPickup) {
      [frontAxleX, rearAxleX].forEach((ax) => {
        [-1, 1].forEach((side) => {
          const flareGeo = new THREE.TorusGeometry(archR + 0.01, 0.028, 10, 24, Math.PI * 1.12);
          const flare = new THREE.Mesh(flareGeo, darkTrimMat);
          flare.position.set(ax, wheelR, side * (hW - 0.012));
          flare.rotation.z = -0.06 * Math.PI;
          group.add(flare);
        });
      });
    }

    // =========================================================================
    // 4. TETO, COLUNAS (A / C), PARA-BRISA E VIGIA TRASEIRO
    // =========================================================================
    const cabinW = W * prof.cabinTaper;
    const roofFrontX = L * prof.roofFrontXRatio;
    const roofRearX = L * prof.roofRearXRatio;
    const roofY = H;

    // Painel de teto esculpido
    const roofShape = new THREE.Shape();
    const rearGlassBaseX = prof.isPickup ? doorRearX - 0.06 : -hL + 0.16;
    const rearGlassBaseY = prof.isPickup ? rearBeltY : rearBeltY - 0.03;

    roofShape.moveTo(roofFrontX, roofY - 0.07);
    roofShape.quadraticCurveTo((roofFrontX + roofRearX) / 2, roofY + 0.02, roofRearX, roofY - 0.04);
    roofShape.lineTo(rearGlassBaseX, rearGlassBaseY);
    roofShape.lineTo(rearGlassBaseX + 0.14, rearGlassBaseY - 0.02);
    roofShape.lineTo(roofRearX - 0.04, roofY - 0.11);
    roofShape.lineTo(roofFrontX - 0.04, roofY - 0.12);
    roofShape.closePath();

    const roofDepth = cabinW - 0.08;
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: roofDepth,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.035,
      bevelSegments: 4
    });
    roofGeo.translate(0, 0, -roofDepth / 2);
    const roofMesh = new THREE.Mesh(roofGeo, prof.carbonRoof ? carbonMat : bodyPaintMat);
    roofMesh.castShadow = true;
    group.add(roofMesh);

    // Teto panorâmico em vidro escuro no topo (exceto teto carbono M3 e Picape)
    if (!prof.carbonRoof && !prof.isPickup) {
      const panoLen = Math.max(0.55, (roofFrontX - roofRearX) * 0.72);
      const pano = new THREE.Mesh(
        new THREE.BoxGeometry(panoLen, 0.02, cabinW * 0.76),
        glassMat
      );
      pano.position.set((roofFrontX + roofRearX) / 2, roofY - 0.015, 0);
      group.add(pano);
    }

    // Racks de teto longitudinais para SUV
    if (prof.hasRoofRails) {
      [-1, 1].forEach((side) => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry((roofFrontX - roofRearX) * 0.88, 0.032, 0.032),
          chromeMat
        );
        rail.position.set((roofFrontX + roofRearX) / 2, roofY + 0.015, side * (cabinW * 0.43));
        group.add(rail);
      });
    }

    // Para-brisa dianteiro inclinado + Colunas A (sobe do capô +X em direção ao teto -X)
    const wsDx = roofFrontX - (doorFrontX + 0.06);
    const wsDy = (roofY - 0.07) - cowlY;
    const wsLen = Math.hypot(wsDx, wsDy);
    const wsAngle = Math.atan2(wsDy, wsDx);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(wsLen, 0.018, cabinW - 0.06),
      glassMat
    );
    windshield.position.set((doorFrontX + 0.06 + roofFrontX) / 2, (cowlY + roofY - 0.07) / 2, 0);
    windshield.rotation.z = wsAngle;
    group.add(windshield);

    [-1, 1].forEach((side) => {
      const aPillar = new THREE.Mesh(
        new THREE.BoxGeometry(wsLen + 0.04, 0.042, 0.048),
        bodyPaintMat
      );
      aPillar.position.set(
        (doorFrontX + 0.06 + roofFrontX) / 2,
        (cowlY + roofY - 0.07) / 2,
        side * (cabinW * 0.48)
      );
      aPillar.rotation.z = wsAngle;
      group.add(aPillar);
    });

    // Vidro traseiro (Vigia)
    const rgDx = roofRearX - rearGlassBaseX;
    const rgDy = roofY - 0.05 - rearGlassBaseY;
    const rgLen = Math.hypot(rgDx, rgDy);
    const rgAngle = Math.atan2(rgDy, rgDx);

    const rearGlass = new THREE.Mesh(
      new THREE.BoxGeometry(rgLen, 0.018, cabinW - 0.08),
      glassMat
    );
    rearGlass.position.set((roofRearX + rearGlassBaseX) / 2, (roofY - 0.05 + rearGlassBaseY) / 2, 0);
    rearGlass.rotation.z = rgAngle;
    group.add(rearGlass);

    // Vigias laterais traseiras (Quarter Windows entre porta e coluna C)
    if (!prof.isPickup && doorRearX > rearGlassBaseX + 0.25) {
      [-1, 1].forEach((side) => {
        const qShape = new THREE.Shape();
        qShape.moveTo(doorRearX, cowlY + (rearBeltY - cowlY) * 0.34);
        qShape.lineTo(doorRearX - 0.06, roofY - 0.08);
        qShape.lineTo(roofRearX, roofY - 0.07);
        qShape.lineTo(rearGlassBaseX + 0.16, rearBeltY - 0.01);
        qShape.closePath();

        const qGlass = new THREE.Mesh(new THREE.ShapeGeometry(qShape), glassMat);
        qGlass.position.z = side * (cabinW * 0.49);
        if (side < 0) qGlass.material = glassMat.clone();
        qGlass.material.side = THREE.DoubleSide;
        group.add(qGlass);
      });
    }

    // =========================================================================
    // 5. CABINE INTERNA DETALHADA (Bancos Concha, Painel, Multimídia e Volante)
    // =========================================================================
    const interiorGroup = new THREE.Group();
    const cabinFloorY = sillTopY + 0.01;
    const dashX = doorFrontX - 0.08;

    // Console central
    const centerConsole = new THREE.Mesh(
      new THREE.BoxGeometry(doorFrontX - doorRearX, 0.22, 0.22),
      interiorAccentMat
    );
    centerConsole.position.set((doorFrontX + doorRearX) / 2, cabinFloorY + 0.11, 0);
    interiorGroup.add(centerConsole);

    // Painel (Dashboard) + Tela Multimídia iluminada
    const dashboard = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, cowlY - cabinFloorY - 0.04, cabinW - 0.12),
      interiorLeatherMat
    );
    dashboard.position.set(dashX, (cowlY + cabinFloorY) / 2, 0);
    interiorGroup.add(dashboard);

    const screenGlowMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.75,
      roughness: 0.15
    });
    const mediaScreen = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.15, 0.30), screenGlowMat);
    mediaScreen.position.set(dashX - 0.17, cowlY + 0.02, 0.02);
    mediaScreen.rotation.z = -0.18;
    interiorGroup.add(mediaScreen);

    // Volante esportivo (lado esquerdo do motorista: -Z)
    const driverZ = -(cabinW * 0.25);
    const steeringCol = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.22, 12),
      darkTrimMat
    );
    steeringCol.rotation.z = Math.PI / 2 - 0.32;
    steeringCol.position.set(dashX - 0.20, cowlY - 0.04, driverZ);
    interiorGroup.add(steeringCol);

    const steeringWheel = new THREE.Mesh(
      new THREE.TorusGeometry(0.155, 0.022, 10, 24),
      darkTrimMat
    );
    steeringWheel.rotation.y = Math.PI / 2;
    steeringWheel.rotation.x = 0.32;
    steeringWheel.position.set(dashX - 0.29, cowlY - 0.01, driverZ);
    interiorGroup.add(steeringWheel);

    // Bancos esportivos dianteiros (Motorista e Passageiro)
    const seatX = (doorFrontX + doorRearX) / 2 - 0.08;
    [-1, 1].forEach((side) => {
      const seatGroup = new THREE.Group();
      const seatZ = side * (cabinW * 0.25);

      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.44), interiorLeatherMat);
      cushion.position.set(seatX + 0.05, cabinFloorY + 0.10, seatZ);
      seatGroup.add(cushion);

      const backrest = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, (roofY - cabinFloorY) * 0.56, 0.42),
        interiorLeatherMat
      );
      backrest.position.set(seatX - 0.16, cabinFloorY + 0.36, seatZ);
      backrest.rotation.z = 0.24;
      seatGroup.add(backrest);

      const headrest = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.17, 0.22),
        caliperMat
      );
      headrest.position.set(seatX - 0.23, cabinFloorY + 0.65, seatZ);
      headrest.rotation.z = 0.20;
      seatGroup.add(headrest);

      interiorGroup.add(seatGroup);
    });

    group.add(interiorGroup);

    // =========================================================================
    // 6. PORTAS ESQUERDA E DIREITA ARTICULADAS (Pivô na Dobradiça Dianteira!)
    // =========================================================================
    const doorLen = doorFrontX - doorRearX;
    const doorHeight = cowlY - sillTopY + 0.02;
    const doorPivots = [];

    [-1, 1].forEach((side) => {
      // Pivô posicionado exatamente na dobradiça frontal da porta
      const pivot = new THREE.Group();
      pivot.position.set(doorFrontX, 0, side * (hW - 0.032));

      // Painel metálico externo da porta
      const doorPanel = new THREE.Mesh(
        new THREE.BoxGeometry(doorLen, doorHeight, 0.065),
        bodyPaintMat
      );
      doorPanel.position.set(-doorLen / 2, sillTopY + doorHeight / 2, 0);
      doorPanel.castShadow = true;
      pivot.add(doorPanel);

      // Forro interno da porta + LED ambiente
      const innerCard = new THREE.Mesh(
        new THREE.BoxGeometry(doorLen * 0.94, doorHeight * 0.88, 0.02),
        interiorLeatherMat
      );
      innerCard.position.set(-doorLen / 2, sillTopY + doorHeight / 2, -side * 0.035);
      pivot.add(innerCard);

      // Maçaneta externa
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.026, 0.024),
        vehicle.isElectric ? chromeMat : darkTrimMat
      );
      handle.position.set(-doorLen * 0.74, cowlY - 0.12, side * 0.038);
      pivot.add(handle);

      // Retrovisor aerodinâmico na porta
      const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.09), darkTrimMat);
      mirrorArm.position.set(-0.14, cowlY + 0.02, side * 0.06);
      pivot.add(mirrorArm);

      const mirrorCap = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.085, 0.14), bodyPaintMat);
      mirrorCap.position.set(-0.16, cowlY + 0.05, side * 0.11);
      pivot.add(mirrorCap);

      // Vidro lateral da porta acompanhando a inclinação do teto
      const winShape = new THREE.Shape();
      winShape.moveTo(0, cowlY);
      winShape.lineTo(-doorLen, cowlY + (rearBeltY - cowlY) * 0.30);
      winShape.lineTo(-doorLen + 0.05, roofY - 0.08);
      winShape.lineTo(-(doorFrontX - roofFrontX), roofY - 0.08);
      winShape.closePath();

      const winMat = glassMat.clone();
      winMat.side = THREE.DoubleSide;
      const doorWindow = new THREE.Mesh(new THREE.ShapeGeometry(winShape), winMat);
      // Inclina levemente o vidro para dentro (tumblehome automotivo)
      doorWindow.position.z = -side * ((W - cabinW) * 0.38);
      doorWindow.rotation.x = side * 0.12;
      pivot.add(doorWindow);

      group.add(pivot);
      doorPivots.push({ pivot, side });
    });

    // =========================================================================
    // 7. FASCIA DIANTEIRA: GRADE, SPLITTER, PLACA E FARÓIS MATRIX LED + FEIXES
    // =========================================================================
    const headlightSpotlights = [];

    // Grade frontal personalizada por estilo
    if (prof.grilleStyle === 'twin_kidney') {
      // Duplo rim vertical estilo BMW M3 Competition
      [-1, 1].forEach((side) => {
        const kidney = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, (noseY - groundY) * 0.74, W * 0.14),
          darkTrimMat
        );
        kidney.position.set(hL + 0.012, (noseY + groundY) * 0.52, side * (W * 0.09));
        group.add(kidney);
      });
    } else if (prof.grilleStyle === 'raptor') {
      // Grade robusta off-road estilo Ford Performance + barra âmbar DRL
      const bullGrille = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.34, W * 0.68),
        darkTrimMat
      );
      bullGrille.position.set(hL + 0.015, noseY - 0.18, 0);
      group.add(bullGrille);

      [-0.22, 0, 0.22].forEach((zPos) => {
        const amberMarker = new THREE.Mesh(
          new THREE.BoxGeometry(0.07, 0.025, 0.07),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 1.0 })
        );
        amberMarker.position.set(hL + 0.02, noseY - 0.04, zPos);
        group.add(amberMarker);
      });
    } else if (prof.grilleStyle !== 'ev_aero') {
      // Grade colmeia esportiva ampla
      const mainGrille = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, (noseY - groundY) * 0.48, W * 0.62),
        darkTrimMat
      );
      mainGrille.position.set(hL + 0.01, groundY + (noseY - groundY) * 0.34, 0);
      group.add(mainGrille);

      if (prof.grilleStyle === 'gti_honeycomb') {
        // Friso vermelho clássico GTI atravessando a dianteira
        const redStripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.055, 0.022, W * 0.78),
          new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.2 })
        );
        redStripe.position.set(hL + 0.016, noseY - 0.05, 0);
        group.add(redStripe);
      }
    } else {
      // Tomada de ar inferior limpa de Elétrico (BYD Seal)
      const evIntake = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.11, W * 0.56),
        darkTrimMat
      );
      evIntake.position.set(hL + 0.008, groundY + 0.08, 0);
      group.add(evIntake);
    }

    // Splitter aerodinâmico inferior dianteiro
    const frontSplitter = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.028, W * 0.94),
      prof.isPickup ? darkTrimMat : carbonMat
    );
    frontSplitter.position.set(hL - 0.02, groundY + 0.01, 0);
    group.add(frontSplitter);

    // Faróis Dianteiros + Feixes de Luz Reais (SpotLight)
    [-1, 1].forEach((side) => {
      const hlZ = side * (W * 0.34);
      const hlY = noseY - 0.04;

      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.085, W * 0.18), darkTrimMat);
      housing.position.set(hL - 0.02, hlY, hlZ);
      housing.rotation.y = -side * 0.18;
      group.add(housing);

      const ledLens = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.052, W * 0.16), headlightGlowMat);
      ledLens.position.set(hL - 0.01, hlY + 0.006, hlZ);
      ledLens.rotation.y = -side * 0.18;
      group.add(ledLens);

      // Feixe de luz real projetado no chão quando os faróis são acesos
      const spot = new THREE.SpotLight(0xe0f2fe, 1.8, 9.5, Math.PI / 5.5, 0.55, 1.4);
      spot.position.set(hL + 0.05, hlY, hlZ);
      const target = new THREE.Object3D();
      target.position.set(hL + 4.8, 0, hlZ * 1.15);
      group.add(target);
      spot.target = target;
      group.add(spot);
      headlightSpotlights.push(spot);
    });

    // Placa dianteira e traseira Mercosul
    const plateTex = getPlateTexture(vehicle.model);
    if (plateTex) {
      const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.35 });
      const fPlate = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.11, 0.38), plateMat);
      fPlate.position.set(hL + 0.022, groundY + 0.16, 0);
      group.add(fPlate);

      const rPlate = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.11, 0.38), plateMat);
      rPlate.position.set(-hL - 0.018, groundY + 0.28, 0);
      group.add(rPlate);
    }

    // =========================================================================
    // 8. FASCIA TRASEIRA: LANTERNAS LED, DIFUSOR, ESCAPAMENTOS & AEROFÓLIO
    // =========================================================================
    // Barra contínua de LED traseira + blocos laterais
    const tailBarY = rearBeltY - 0.14;
    const tailLightBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.042, W * 0.84),
      taillightGlowMat
    );
    tailLightBar.position.set(-hL - 0.008, tailBarY, 0);
    group.add(tailLightBar);

    [-1, 1].forEach((side) => {
      const tailCluster = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.078, W * 0.18),
        taillightGlowMat
      );
      tailCluster.position.set(-hL + 0.01, tailBarY, side * (W * 0.34));
      group.add(tailCluster);
    });

    // Difusor traseiro esportivo
    const rearDiffuser = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.12, W * 0.84),
      carbonMat
    );
    rearDiffuser.position.set(-hL + 0.05, groundY + 0.08, 0);
    group.add(rearDiffuser);

    // Ponteiras de escapamento (0 para Elétricos, 2 ou 4 para Combustão/Híbridos!)
    if (prof.exhaustCount > 0) {
      const pipePositions =
        prof.exhaustCount === 4
          ? [-W * 0.31, -W * 0.23, W * 0.23, W * 0.31]
          : [-W * 0.28, W * 0.28];

      pipePositions.forEach((zPos) => {
        const pipeOuter = new THREE.Mesh(
          new THREE.CylinderGeometry(0.042, 0.042, 0.14, 18, 1, true),
          chromeMat
        );
        pipeOuter.rotation.z = Math.PI / 2;
        pipeOuter.position.set(-hL - 0.02, groundY + 0.085, zPos);
        group.add(pipeOuter);

        const pipeInner = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.035, 0.12, 16),
          darkTrimMat
        );
        pipeInner.rotation.z = Math.PI / 2;
        pipeInner.position.set(-hL - 0.01, groundY + 0.085, zPos);
        group.add(pipeInner);
      });
    }

    // Aerofólio Esportivo (Porsche 911) / Lip Spoiler (Sedãs) / Roof Spoiler (GTI)
    if (prof.hasRearWing) {
      [-1, 1].forEach((side) => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.13, 0.022), darkTrimMat);
        strut.position.set(-hL + 0.18, rearBeltY + 0.04, side * (W * 0.26));
        strut.rotation.z = -0.25;
        group.add(strut);
      });
      const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, W * 0.84), carbonMat);
      wingBlade.position.set(-hL + 0.16, rearBeltY + 0.11, 0);
      wingBlade.rotation.z = 0.09;
      group.add(wingBlade);
    } else if (prof.hasLipSpoiler) {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.026, W * 0.78), carbonMat);
      lip.position.set(-hL + 0.09, rearBeltY - 0.02, 0);
      lip.rotation.z = 0.15;
      group.add(lip);
    } else if (prof.hasRoofSpoiler) {
      const rSpoiler = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.032, cabinW * 0.94), bodyPaintMat);
      rSpoiler.position.set(roofRearX - 0.08, roofY - 0.02, 0);
      rSpoiler.rotation.z = 0.08;
      group.add(rSpoiler);
    }

    // =========================================================================
    // 9. AS 4 RODAS COMPLETAS (Pneus, Aros, Raios, Discos e Pinças Fixas)
    // =========================================================================
    const wheelSpinners = [];
    const trackZ = hW - prof.tireWidth * 0.44;

    [
      { x: frontAxleX, z: trackZ, right: true },
      { x: frontAxleX, z: -trackZ, right: false },
      { x: rearAxleX, z: trackZ, right: true },
      { x: rearAxleX, z: -trackZ, right: false }
    ].forEach((wPos) => {
      const wObj = createDetailedWheel(
        wheelR,
        prof.tireWidth,
        wPos.right,
        wheelAlloyMat,
        brakeDiscMat,
        caliperMat,
        prof.offroadTires
      );
      wObj.root.position.set(wPos.x, wheelR, wPos.z);
      group.add(wObj.root);
      wheelSpinners.push(wObj.spinGroup);
    });

    // =========================================================================
    // 10. HOTSPOTS TÉCNICOS 3D (Coordenadas Reais no Mundo p/ Projeção de UI)
    // =========================================================================
    const hotspots = [
      {
        id: 'engine',
        label: vehicle.isElectric ? 'Propulsão Elétrica' : 'Motorização',
        detail: `${specs.engine} • ${specs.powerHp} cv e ${specs.torqueKgfm} kgfm`,
        position: new THREE.Vector3(
          vehicle.id.includes('911') ? -hL * 0.65 : hL * 0.62,
          noseY + 0.22,
          0
        )
      },
      {
        id: 'chassis',
        label: 'Dimensões & Tração',
        detail: `${(specs.lengthMm / 1000).toFixed(2)}m comp. • Entre-eixos ${(specs.wheelbaseMm / 1000).toFixed(2)}m • ${specs.drivetrain}`,
        position: new THREE.Vector3(0, H + 0.14, 0)
      },
      {
        id: 'brakes',
        label: 'Performance & Freios',
        detail: `0 a 100 km/h em ${specs.zeroToHundred}s • Máx. ${specs.topSpeedKmh} km/h`,
        position: new THREE.Vector3(frontAxleX, wheelR + 0.15, hW + 0.05)
      },
      {
        id: 'trunk',
        label: prof.isPickup ? 'Caçamba Off-Road' : 'Porta-Malas',
        detail: `Capacidade de ${specs.trunkLiters} litros • Peso ${specs.weightKg} kg`,
        position: new THREE.Vector3(-hL * 0.78, rearBeltY + 0.14, 0)
      }
    ];

    // Estado interno para animações suaves por frame
    let targetDoorOpen = opts.doorsOpen ? 1 : 0;
    let currentDoorOpen = 0;
    let wheelsSpinning = Boolean(opts.wheelsSpinning);
    let lightsEnabled = opts.headlights !== undefined ? Boolean(opts.headlights) : true;

    function applyLights(on) {
      lightsEnabled = on;
      headlightGlowMat.emissiveIntensity = on ? 1.35 : 0.05;
      taillightGlowMat.emissiveIntensity = on ? 1.25 : 0.12;
      headlightSpotlights.forEach((s) => {
        s.intensity = on ? 2.1 : 0;
      });
    }
    applyLights(lightsEnabled);

    return {
      group: group,
      hotspots: hotspots,
      dimensions: { length: L, width: W, height: H, wheelbase: WB },

      setPaintColor: function (paintObj) {
        if (!paintObj) return;
        bodyPaintMat.color.set(paintObj.hex);
        bodyPaintMat.metalness = paintObj.metalness;
        bodyPaintMat.roughness = paintObj.roughness;
      },

      setWheelFinish: function (finishObj) {
        if (!finishObj) return;
        wheelAlloyMat.color.set(finishObj.hex);
        wheelAlloyMat.metalness = finishObj.metalness;
        wheelAlloyMat.roughness = finishObj.roughness;
      },

      setHeadlights: function (on) {
        applyLights(Boolean(on));
      },

      setDoorsOpen: function (open) {
        targetDoorOpen = open ? 1 : 0;
      },

      setWheelsSpinning: function (spinning) {
        wheelsSpinning = Boolean(spinning);
      },

      update: function (dt) {
        // Animação suave de abertura das portas para fora da carroceria
        currentDoorOpen += (targetDoorOpen - currentDoorOpen) * Math.min(1, dt * 6.5);
        const maxAngle = 0.92; // ~53 graus
        doorPivots.forEach((d) => {
          d.pivot.rotation.y = d.side * currentDoorOpen * maxAngle;
        });

        // Giro realista das rodas (sentido horário para frente no eixo +X -> rotação -Z!)
        if (wheelsSpinning) {
          const angularVel = dt * 11.5;
          wheelSpinners.forEach((spinGrp) => {
            spinGrp.rotation.z -= angularVel;
          });
        }
      }
    };
  }

  return {
    createStudioEnvironment: createStudioEnvironment,
    buildVehicle3D: buildVehicle3D
  };
})();
