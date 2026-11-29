/**
 * VELOCE MOTORS 3D - Gerenciador de Cenas 3D (Showroom Interativo, Arena Comparativa 1:1 & Mini-Hero)
 * Inclui motor principal WebGL (Three.js PBR) + Motor 3D Nativo Canvas Fallback (100% funcional mesmo sem internet)
 * + Renderizador de Ilustrações Automotivas para os Cards do Catálogo.
 */

window.VeloceViewer3D = (function () {
  const CAMERA_PRESETS = {
    front34: { theta: 0.62, phi: 1.24, radius: 5.5, targetY: 0.72 },
    side: { theta: Math.PI / 2, phi: 1.38, radius: 5.8, targetY: 0.72 },
    rear34: { theta: 2.52, phi: 1.23, radius: 5.6, targetY: 0.75 },
    top: { theta: 0.01, phi: 0.28, radius: 6.8, targetY: 0.45 },
    wheel: { theta: 1.08, phi: 1.44, radius: 2.85, targetY: 0.42 },
    cockpit: { theta: 1.35, phi: 1.18, radius: 3.35, targetY: 0.92 }
  };

  const COMPARE_PRESETS = {
    front: { theta: 0.22, phi: 1.22, radius: 8.8, targetY: 0.78 },
    side: { theta: Math.PI / 2, phi: 1.34, radius: 9.8, targetY: 0.78 },
    rear: { theta: Math.PI - 0.22, phi: 1.22, radius: 8.8, targetY: 0.78 },
    top: { theta: 0.01, phi: 0.25, radius: 10.6, targetY: 0.4 }
  };

  /**
   * Utilitário de cor hexadecimal para RGB com ajuste de brilho
   */
  function shadeHex(hex, percent) {
    const clean = (hex || '#3b82f6').replace('#', '');
    const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
    const r = Math.min(255, Math.max(0, ((num >> 16) & 255) + percent));
    const g = Math.min(255, Math.max(0, ((num >> 8) & 255) + percent));
    const b = Math.min(255, Math.max(0, (num & 255) + percent));
    return `rgb(${r}, ${g}, ${b})`;
  }

  /**
   * Renderiza silhueta automotiva vetorial estilizada em alta resolução para os cards do catálogo
   * (Funciona 100% offline/online sem depender de fotos externas quebradas)
   */
  function renderCarCardIllustration(canvas, vehicle, customHex) {
    if (!canvas || !vehicle) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 380;
    const h = canvas.clientHeight || 200;
    canvas.width = w * dpr;
    canvas.height = h * dpr;

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // Fundo de estúdio automotivo com iluminação radial
    const bgGrad = ctx.createRadialGradient(w * 0.52, h * 0.42, 10, w * 0.5, h * 0.5, w * 0.7);
    bgGrad.addColorStop(0, '#1e293b');
    bgGrad.addColorStop(0.65, '#0f172a');
    bgGrad.addColorStop(1, '#080c14');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Linha de horizonte e reflexo de estúdio
    const floorY = h * 0.78;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(w, floorY);
    ctx.stroke();

    const colorObj =
      window.VELOCE_DATA.paintColors.find((c) => c.id === vehicle.defaultColor) || { hex: '#3b82f6' };
    const baseHex = customHex || colorObj.hex;

    // Escala proporcional real (baseada em 5.4m máx)
    const scale = (w * 0.74) / 5.1;
    const carLen = (vehicle.specs.lengthMm / 1000) * scale;
    const carH = (vehicle.specs.heightMm / 1000) * scale;
    const cx = w * 0.5;
    const leftX = cx - carLen / 2;
    const rightX = cx + carLen / 2;

    // Sombra sob o carro
    const shadowGrad = ctx.createRadialGradient(cx, floorY + 2, 10, cx, floorY + 2, carLen * 0.55);
    shadowGrad.addColorStop(0, 'rgba(0,0,0,0.85)');
    shadowGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(cx, floorY + 3, carLen * 0.52, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    const bt = vehicle.bodyType;
    const isPickup = bt === 'pickup';
    const isSuv = bt === 'suv' || bt === 'coupe_suv';
    const isSupercar = bt === 'supercar';
    const wheelR = (isPickup ? 0.42 : isSuv ? 0.39 : 0.345) * scale;
    const groundClear = (isPickup ? 0.25 : isSuv ? 0.20 : isSupercar ? 0.11 : 0.14) * scale;
    const bodyBottom = floorY - groundClear;
    const beltY = floorY - carH * (isPickup ? 0.62 : isSuv ? 0.63 : 0.58);
    const roofTop = floorY - carH;

    // Gradiente metálico da carroceria
    const paintGrad = ctx.createLinearGradient(cx, roofTop, cx, bodyBottom);
    paintGrad.addColorStop(0, shadeHex(baseHex, 42));
    paintGrad.addColorStop(0.45, baseHex);
    paintGrad.addColorStop(0.85, shadeHex(baseHex, -32));
    paintGrad.addColorStop(1, shadeHex(baseHex, -58));

    // Silhueta principal (Frente voltada p/ direita p/ sensação de velocidade)
    ctx.save();
    ctx.fillStyle = paintGrad;
    ctx.beginPath();
    ctx.moveTo(leftX + 8, bodyBottom - 3);
    ctx.lineTo(rightX - 10, bodyBottom - 2);
    // Frente (nariz)
    ctx.quadraticCurveTo(rightX + 3, bodyBottom - carH * 0.2, rightX - 2, beltY + carH * 0.12);
    // Capô
    ctx.bezierCurveTo(
      rightX - carLen * 0.08,
      beltY + 2,
      rightX - carLen * 0.22,
      beltY,
      rightX - carLen * 0.30,
      beltY
    );
    // Para-brisa e Teto
    const roofFront = rightX - carLen * 0.43;
    const roofRear = isPickup
      ? cx - carLen * 0.04
      : bt === 'coupe_suv' || bt === 'fastback_sedan' || isSupercar
      ? leftX + carLen * 0.22
      : leftX + carLen * 0.14;

    ctx.lineTo(roofFront, roofTop + 3);
    ctx.quadraticCurveTo((roofFront + roofRear) / 2, roofTop - 3, roofRear, roofTop + 3);

    if (isPickup) {
      ctx.lineTo(roofRear - 6, beltY - 2);
      ctx.lineTo(leftX + 5, beltY);
      ctx.lineTo(leftX + 2, bodyBottom - 8);
    } else {
      ctx.lineTo(leftX + 8, beltY + 3);
      ctx.quadraticCurveTo(leftX - 2, (beltY + bodyBottom) / 2, leftX + 8, bodyBottom - 3);
    }
    ctx.closePath();
    ctx.fill();

    // Brilho especular de estúdio na linha de cintura
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(leftX + 14, beltY + 5);
    ctx.lineTo(rightX - 16, beltY + 8);
    ctx.stroke();

    // Vidros laterais (Greenhouse)
    ctx.fillStyle = 'rgba(10, 18, 32, 0.86)';
    ctx.beginPath();
    ctx.moveTo(rightX - carLen * 0.32, beltY - 1);
    ctx.lineTo(roofFront + 3, roofTop + 7);
    ctx.lineTo(roofRear - 4, roofTop + 7);
    ctx.lineTo(isPickup ? roofRear - 8 : leftX + carLen * 0.14, beltY - 1);
    ctx.closePath();
    ctx.fill();

    // Farol LED dianteiro e Lanterna LED traseira com brilho
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(rightX - 14, beltY + carH * 0.07, 13, 4.5);

    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(leftX + 2, beltY + 4, 12, 4.5);
    ctx.shadowBlur = 0;

    // Caixas de roda e Rodas esportivas
    const fWheelX = cx + carLen * 0.285;
    const rWheelX = cx - carLen * 0.285;
    [rWheelX, fWheelX].forEach((wx) => {
      // Arco escuro
      ctx.fillStyle = '#070a10';
      ctx.beginPath();
      ctx.arc(wx, floorY - wheelR, wheelR + 3.5, Math.PI, 0, false);
      ctx.lineTo(wx + wheelR + 3.5, floorY);
      ctx.lineTo(wx - wheelR - 3.5, floorY);
      ctx.closePath();
      ctx.fill();

      // Pneu
      const wy = floorY - wheelR;
      ctx.fillStyle = '#181b22';
      ctx.beginPath();
      ctx.arc(wx, wy, wheelR, 0, Math.PI * 2);
      ctx.fill();

      // Aro Liga Leve + Raios
      const rimR = wheelR * 0.66;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(wx, wy, rimR, 0, Math.PI * 2);
      ctx.stroke();

      // Pinça de freio colorida
      ctx.fillStyle = vehicle.caliperColor || '#ef4444';
      ctx.beginPath();
      ctx.arc(wx - rimR * 0.45, wy - rimR * 0.2, rimR * 0.28, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.4;
      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2 - 0.3;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + Math.cos(a) * rimR, wy + Math.sin(a) * rimR);
        ctx.stroke();
      }
    });

    ctx.restore();
  }

  /**
   * Motor 3D Fallback em Canvas Puro (Caso o navegador esteja 100% sem internet e sem cache do Three.js)
   * Projeta geometria 3D real rotacionável em 360° para nunca falhar na apresentação!
   */
  function createOfflineCanvasStage(container, options) {
    const mode = (options && options.mode) || 'showroom';
    container.innerHTML = '';
    container.style.position = 'relative';

    const canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.cursor = 'grab';
    container.appendChild(canvas);

    const overlayLayer = document.createElement('div');
    overlayLayer.className = 'v3d-overlay-layer';
    container.appendChild(overlayLayer);

    const initP = mode === 'compare' ? COMPARE_PRESETS.front : CAMERA_PRESETS.front34;
    let theta = initP.theta;
    let phi = initP.phi;
    let radius = mode === 'hero' ? 5.25 : initP.radius;
    let goalTheta = theta;
    let goalPhi = phi;
    let goalRadius = radius;

    let autoRotate = Boolean(options && options.autoRotate);
    let hotspotsVisible = options && options.showHotspots !== undefined ? Boolean(options.showHotspots) : true;
    let envMode = (options && options.environment) || 'dark';
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let vehiclesList = [];
    let paintHex = '#dc2626';
    let wheelHex = '#cbd5e1';
    let targetDoor = 0;
    let currDoor = 0;
    let lightsOn = true;
    let wheelAngle = 0;
    let wheelsSpin = false;
    let animId = null;
    let hotspotEls = [];
    let tooltipEl = null;

    canvas.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.style.cursor = 'grabbing';
      if (tooltipEl) tooltipEl.classList.add('hidden');
    });
    window.addEventListener('pointerup', () => {
      if (dragging) {
        dragging = false;
        canvas.style.cursor = 'grab';
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      goalTheta -= (e.clientX - lastX) * 0.009;
      goalPhi = Math.max(0.28, Math.min(1.48, goalPhi - (e.clientY - lastY) * 0.008));
      lastX = e.clientX;
      lastY = e.clientY;
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (mode === 'hero') return;
        e.preventDefault();
        const minR = mode === 'compare' ? 5.2 : 2.8;
        const maxR = mode === 'compare' ? 14.0 : 9.0;
        goalRadius = Math.max(minR, Math.min(maxR, goalRadius + e.deltaY * 0.0038));
      },
      { passive: false }
    );

    function project3D(x, y, z, w, h) {
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);

      const cy = y - 0.72;
      const rx = -x * sinT + z * cosT;
      const rz = x * cosT + z * sinT;
      const ry = cy * sinP - rz * cosP;
      const depth = cy * cosP + rz * sinP + radius * 1.28;
      const fov = Math.min(w, h) * 1.25;
      const scale = fov / Math.max(1.1, depth);
      return { sx: w / 2 + rx * scale, sy: h * 0.56 - ry * scale, depth, scale };
    }

    function computeShadedHex(pts, baseColor) {
      const ux = pts[1][0] - pts[0][0];
      const uy = pts[1][1] - pts[0][1];
      const uz = pts[1][2] - pts[0][2];
      const vx = pts[2][0] - pts[0][0];
      const vy = pts[2][1] - pts[0][1];
      const vz = pts[2][2] - pts[0][2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      const dot = Math.abs(nx * 0.45 + ny * 0.78 + nz * 0.42);
      return shadeHex(baseColor, Math.round((dot - 0.52) * 85));
    }

    function drawDetailedCar3D(faces, veh, offsetZ, cHex, wHex, w, h) {
      const specs = veh.specs;
      const L = specs.lengthMm / 1000;
      const W = specs.widthMm / 1000;
      const H = specs.heightMm / 1000;
      const WB = specs.wheelbaseMm / 1000;
      const hL = L / 2;
      const hW = W / 2;
      const bt = veh.bodyType;
      const isPickup = bt === 'pickup';
      const isSuv = bt === 'suv' || bt === 'coupe_suv';
      const isSupercar = bt === 'supercar';

      const gY = isPickup ? 0.26 : isSuv ? 0.20 : isSupercar ? 0.12 : 0.14;
      const noseY = isPickup ? 0.96 : isSuv ? 0.78 : isSupercar ? 0.42 : 0.52;
      const beltY = H * (isPickup ? 0.63 : isSuv ? 0.64 : 0.59);
      const roofFrontX = L * 0.09;
      const roofRearX = isPickup ? -L * 0.06 : bt === 'suv' || bt === 'hot_hatch' ? -L * 0.35 : -L * 0.26;
      const cabW = hW * 0.81;

      const addFace = (pts, col, isFlatColor, stroke) => {
        const shifted = pts.map((p) => [p[0], p[1], p[2] + offsetZ]);
        const proj = shifted.map((p) => project3D(p[0], p[1], p[2], w, h));
        const avgD = proj.reduce((s, p) => s + p.depth, 0) / proj.length;
        const fill = isFlatColor ? col : computeShadedHex(shifted, col);
        faces.push({ proj, avgD, color: fill, stroke: stroke || 'rgba(255,255,255,0.10)' });
      };

      // Sombra de contato no piso
      addFace(
        [
          [-hL * 1.03, 0.005, -hW * 1.05],
          [hL * 1.03, 0.005, -hW * 1.05],
          [hL * 1.03, 0.005, hW * 1.05],
          [-hL * 1.03, 0.005, hW * 1.05]
        ],
        'rgba(2, 6, 14, 0.72)',
        true,
        'transparent'
      );

      // Feixes luminosos dos faróis no chão
      if (lightsOn) {
        [-hW * 0.55, hW * 0.55].forEach((lz) => {
          addFace(
            [
              [hL, 0.008, lz - 0.16],
              [hL + 1.9, 0.008, lz - 0.52],
              [hL + 1.9, 0.008, lz + 0.52],
              [hL, 0.008, lz + 0.16]
            ],
            'rgba(56, 189, 248, 0.18)',
            true,
            'transparent'
          );
        });
      }

      const cowlX = L * 0.22;
      const rearDeckX = isPickup ? roofRearX - 0.05 : -hL + 0.12;

      // Assoalho central e interior visível ao abrir portas
      addFace([[-0.55, gY + 0.08, -hW * 0.85], [cowlX, gY + 0.08, -hW * 0.85], [cowlX, gY + 0.08, hW * 0.85], [-0.55, gY + 0.08, hW * 0.85]], '#111827', true);
      // Bancos internos 3D
      [-hW * 0.38, hW * 0.38].forEach((sz) => {
        addFace([[-0.22, gY + 0.12, sz - 0.18], [-0.08, beltY + 0.18, sz - 0.18], [-0.08, beltY + 0.18, sz + 0.18], [-0.22, gY + 0.12, sz + 0.18]], '#1e293b', true);
      });

      // Para-lamas dianteiros e traseiros + portas articuladas
      [-1, 1].forEach((side) => {
        const z = side * hW;
        // Lateral dianteira
        addFace([[cowlX, gY, z], [hL, gY + 0.03, z], [hL, noseY, z], [cowlX, beltY, z]], cHex, false);
        // Lateral traseira
        addFace([[-hL, gY + 0.04, z], [-0.48, gY, z], [-0.48, beltY, z], [-hL, beltY * 0.96, z]], cHex, false);

        // Porta com rotação real na dobradiça frontal (cowlX)
        const dAng = side * currDoor * 0.88;
        const dLen = cowlX - -0.48;
        const endX = cowlX - Math.cos(dAng) * dLen;
        const endZ = z + Math.sin(dAng) * dLen;
        addFace([[endX, gY + 0.04, endZ], [cowlX, gY + 0.04, z], [cowlX, beltY, z], [endX, beltY, endZ]], cHex, false);
      });

      // Capô esculpido, Frente, Traseira e Teto
      addFace([[cowlX, beltY, -hW], [hL, noseY, -hW * 0.94], [hL, noseY, hW * 0.94], [cowlX, beltY, hW]], cHex, false);
      addFace([[hL, gY + 0.03, -hW * 0.94], [hL, gY + 0.03, hW * 0.94], [hL, noseY, hW * 0.94], [hL, noseY, -hW * 0.94]], '#111827', false);
      addFace([[-hL, gY + 0.04, -hW * 0.95], [-hL, gY + 0.04, hW * 0.95], [-hL, beltY * 0.96, hW * 0.95], [-hL, beltY * 0.96, -hW * 0.95]], shadeHex(cHex, -25), true);

      // Caçamba ou Tampa traseira
      addFace([[-hL, beltY * 0.96, -hW * 0.92], [rearDeckX, beltY, -hW * 0.92], [rearDeckX, beltY, hW * 0.92], [-hL, beltY * 0.96, hW * 0.92]], isPickup ? '#181c26' : cHex, isPickup);

      // Teto, Para-brisa, Vigia Traseiro e Janelas Laterais
      addFace([[roofRearX, H, -cabW], [roofFrontX, H, -cabW], [roofFrontX, H, cabW], [roofRearX, H, cabW]], bt === 'sport_sedan' ? '#1e222b' : shadeHex(cHex, 28), true);
      addFace([[roofFrontX, H, -cabW], [cowlX, beltY, -hW * 0.92], [cowlX, beltY, hW * 0.92], [roofFrontX, H, cabW]], 'rgba(12, 22, 38, 0.86)', true, 'rgba(148,163,184,0.28)');
      addFace([[rearDeckX, beltY, -hW * 0.9], [roofRearX, H, -cabW], [roofRearX, H, cabW], [rearDeckX, beltY, hW * 0.9]], 'rgba(12, 22, 38, 0.86)', true, 'rgba(148,163,184,0.25)');

      [-1, 1].forEach((side) => {
        addFace(
          [
            [roofRearX, H - 0.02, side * cabW],
            [roofFrontX, H - 0.02, side * cabW],
            [cowlX - 0.04, beltY, side * hW * 0.94],
            [rearDeckX + 0.05, beltY, side * hW * 0.94]
          ],
          'rgba(10, 18, 32, 0.84)',
          true
        );
      });

      // Faróis LED e Lanterna Traseira Contínua
      const hlColor = lightsOn ? '#e0f2fe' : '#475569';
      const tlColor = lightsOn ? '#ef4444' : '#7f1d1d';
      [-1, 1].forEach((side) => {
        addFace(
          [
            [hL + 0.015, noseY - 0.09, side * hW * 0.50],
            [hL + 0.015, noseY - 0.09, side * hW * 0.88],
            [hL + 0.015, noseY - 0.01, side * hW * 0.88],
            [hL + 0.015, noseY - 0.01, side * hW * 0.50]
          ],
          hlColor,
          true
        );
      });
      addFace(
        [
          [-hL - 0.015, beltY * 0.82, -hW * 0.88],
          [-hL - 0.015, beltY * 0.82, hW * 0.88],
          [-hL - 0.015, beltY * 0.90, hW * 0.88],
          [-hL - 0.015, beltY * 0.90, -hW * 0.88]
        ],
        tlColor,
        true
      );

      // As 4 Rodas 3D Poligonais com Raios e Pinças Coloridas
      const wR = isPickup ? 0.42 : isSuv ? 0.39 : 0.345;
      const fAxle = WB * 0.51;
      const rAxle = -WB * 0.49;
      [fAxle, rAxle].forEach((ax) => {
        [-1, 1].forEach((side) => {
          const wz = side * (hW + 0.012);
          const segs = 12;
          const tirePts = [];
          const rimPts = [];
          for (let i = 0; i < segs; i++) {
            const a = (i / segs) * Math.PI * 2 + wheelAngle;
            tirePts.push([ax + Math.cos(a) * wR, wR + Math.sin(a) * wR, wz]);
            rimPts.push([ax + Math.cos(a) * (wR * 0.65), wR + Math.sin(a) * (wR * 0.65), wz + side * 0.006]);
          }
          addFace(tirePts, '#151821', true, '#262b38');
          addFace(rimPts, wHex, true, '#94a3b8');
          // Pinça de freio esportiva
          addFace(
            [
              [ax - wR * 0.38, wR + 0.02, wz + side * 0.01],
              [ax - wR * 0.16, wR + 0.02, wz + side * 0.01],
              [ax - wR * 0.16, wR + wR * 0.38, wz + side * 0.01],
              [ax - wR * 0.38, wR + wR * 0.38, wz + side * 0.01]
            ],
            veh.caliperColor || '#ef4444',
            true
          );
        });
      });
    }

    function rebuildOverlays() {
      overlayLayer.innerHTML = '';
      hotspotEls = [];
      tooltipEl = null;

      if (mode === 'showroom' && vehiclesList[0]) {
        const v = vehiclesList[0].vehicle;
        const L = v.specs.lengthMm / 1000;
        const W = v.specs.widthMm / 1000;
        const H = v.specs.heightMm / 1000;

        tooltipEl = document.createElement('div');
        tooltipEl.className = 'v3d-hotspot-card hidden';
        overlayLayer.appendChild(tooltipEl);

        const pts = [
          { label: v.isElectric ? 'Propulsão Elétrica' : 'Motorização', detail: `${v.specs.engine} • ${v.specs.powerHp} cv`, pos: [v.id.includes('911') ? -L * 0.32 : L * 0.32, H * 0.62, 0] },
          { label: 'Dimensões & Tração', detail: `${L.toFixed(2)}m comp. • ${v.specs.drivetrain}`, pos: [0, H + 0.14, 0] },
          { label: 'Performance & Freios', detail: `0 a 100 km/h em ${v.specs.zeroToHundred}s • Máx. ${v.specs.topSpeedKmh} km/h`, pos: [L * 0.28, 0.48, W * 0.52] },
          { label: 'Capacidade de Carga', detail: `${v.specs.trunkLiters} litros • Peso ${v.specs.weightKg} kg`, pos: [-L * 0.40, H * 0.68, 0] }
        ];

        pts.forEach((hs, idx) => {
          const pin = document.createElement('button');
          pin.type = 'button';
          pin.className = 'v3d-hotspot-pin';
          pin.innerHTML = `<span class="v3d-pin-dot">${idx + 1}</span><span class="v3d-pin-label">${hs.label}</span>`;
          pin.addEventListener('click', (ev) => {
            ev.stopPropagation();
            tooltipEl.innerHTML = `<strong>${hs.label}</strong><p>${hs.detail}</p>`;
            tooltipEl.classList.remove('hidden');
          });
          overlayLayer.appendChild(pin);
          hotspotEls.push({ el: pin, pos: hs.pos, always: false });
        });
      } else if (mode === 'compare') {
        vehiclesList.forEach((item) => {
          const v = item.vehicle;
          const H = v.specs.heightMm / 1000;
          const tag = document.createElement('div');
          tag.className = 'v3d-compare-tag';
          tag.innerHTML = `<span class="v3d-tag-title">${v.brand} ${v.model}</span><span class="v3d-tag-meta">${(v.specs.lengthMm / 1000).toFixed(2).replace('.', ',')}m × ${H.toFixed(2).replace('.', ',')}m • ${v.specs.powerHp} cv</span>`;
          overlayLayer.appendChild(tag);
          hotspotEls.push({ el: tag, pos: [0, H + 0.35, item.offsetZ || 0], always: true });
        });
      }
    }

    function loop() {
      animId = requestAnimationFrame(loop);
      if (container.offsetParent === null) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      if (autoRotate && !dragging) goalTheta += 0.0065;
      if (wheelsSpin) wheelAngle -= 0.22;

      theta += (goalTheta - theta) * 0.12;
      phi += (goalPhi - phi) * 0.12;
      radius += (goalRadius - radius) * 0.12;
      currDoor += (targetDoor - currDoor) * 0.14;

      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.scale(dpr, dpr);

      const grad = ctx.createRadialGradient(w / 2, h * 0.45, 20, w / 2, h / 2, w * 0.72);
      if (envMode === 'light') {
        grad.addColorStop(0, '#f8fafc');
        grad.addColorStop(1, '#cbd5e1');
      } else if (envMode === 'cyber') {
        grad.addColorStop(0, '#170d36');
        grad.addColorStop(1, '#060412');
      } else {
        grad.addColorStop(0, '#172338');
        grad.addColorStop(1, '#080c14');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Piso calibrado em metros (1 célula = 1m)
      const gridRange = mode === 'compare' ? 6 : 4;
      ctx.strokeStyle = envMode === 'cyber' ? 'rgba(232, 121, 249, 0.22)' : envMode === 'light' ? 'rgba(37, 99, 235, 0.18)' : 'rgba(56, 189, 248, 0.16)';
      ctx.lineWidth = 1;
      for (let g = -gridRange; g <= gridRange; g++) {
        const p1 = project3D(-gridRange, 0, g, w, h);
        const p2 = project3D(gridRange, 0, g, w, h);
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();

        const q1 = project3D(g, 0, -gridRange, w, h);
        const q2 = project3D(g, 0, gridRange, w, h);
        ctx.beginPath();
        ctx.moveTo(q1.sx, q1.sy);
        ctx.lineTo(q2.sx, q2.sy);
        ctx.stroke();
      }

      const allFaces = [];
      vehiclesList.forEach((item) => {
        drawDetailedCar3D(allFaces, item.vehicle, item.offsetZ || 0, item.hex || paintHex, item.wheelHex || wheelHex, w, h);
      });

      allFaces.sort((a, b) => b.avgD - a.avgD);
      allFaces.forEach((f) => {
        ctx.fillStyle = f.color;
        ctx.strokeStyle = f.stroke;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(f.proj[0].sx, f.proj[0].sy);
        for (let i = 1; i < f.proj.length; i++) ctx.lineTo(f.proj[i].sx, f.proj[i].sy);
        ctx.closePath();
        ctx.fill();
        if (f.stroke !== 'transparent') ctx.stroke();
      });

      ctx.restore();

      // Atualiza Hotspots / Etiquetas 3D
      hotspotEls.forEach((hs) => {
        if (!hs.always && !hotspotsVisible) {
          hs.el.style.display = 'none';
          return;
        }
        hs.el.style.display = '';
        const p = project3D(hs.pos[0], hs.pos[1], hs.pos[2], w, h);
        hs.el.style.transform = `translate(-50%, -50%) translate(${p.sx.toFixed(1)}px, ${p.sy.toFixed(1)}px)`;
      });
    }
    loop();

    return {
      loadVehicle: (v, cfg) => {
        const col = window.VELOCE_DATA.paintColors.find((c) => c.id === ((cfg && cfg.colorId) || v.defaultColor));
        const whl = window.VELOCE_DATA.wheelFinishes.find((w) => w.id === ((cfg && cfg.wheelId) || v.defaultWheel));
        paintHex = col ? col.hex : '#dc2626';
        wheelHex = whl ? whl.hex : '#cbd5e1';
        targetDoor = cfg && cfg.doorsOpen ? 1 : 0;
        lightsOn = cfg && cfg.headlights !== undefined ? Boolean(cfg.headlights) : true;
        wheelsSpin = Boolean(cfg && cfg.wheelsSpinning);
        vehiclesList = [{ vehicle: v, offsetZ: 0, hex: paintHex, wheelHex: wheelHex }];
        rebuildOverlays();
      },
      setCompareVehicles: (arr) => {
        const spacing = arr.length === 3 ? 2.55 : 2.85;
        const startZ = -((arr.length - 1) * spacing) / 2;
        vehiclesList = arr.map((v, idx) => {
          const col = window.VELOCE_DATA.paintColors.find((c) => c.id === v.defaultColor);
          const whl = window.VELOCE_DATA.wheelFinishes.find((w) => w.id === v.defaultWheel);
          return {
            vehicle: v,
            offsetZ: startZ + idx * spacing,
            hex: col ? col.hex : '#3b82f6',
            wheelHex: whl ? whl.hex : '#cbd5e1'
          };
        });
        rebuildOverlays();
      },
      setPaintColor: (col) => {
        if (col) {
          paintHex = col.hex;
          if (vehiclesList[0]) vehiclesList[0].hex = col.hex;
        }
      },
      setWheelFinish: (whl) => {
        if (whl) {
          wheelHex = whl.hex;
          if (vehiclesList[0]) vehiclesList[0].wheelHex = whl.hex;
        }
      },
      setHeadlights: (on) => { lightsOn = Boolean(on); },
      setDoorsOpen: (open) => { targetDoor = open ? 1 : 0; },
      setWheelsSpinning: (s) => { wheelsSpin = Boolean(s); },
      setAutoRotate: (r) => { autoRotate = Boolean(r); },
      setEnvironmentMode: (m) => { envMode = m; },
      setHotspotsVisible: (vis) => {
        hotspotsVisible = Boolean(vis);
        if (!vis && tooltipEl) tooltipEl.classList.add('hidden');
      },
      setCameraPreset: (name, isComp) => {
        const p = (isComp ? COMPARE_PRESETS : CAMERA_PRESETS)[name];
        if (p) {
          goalTheta = p.theta;
          goalPhi = p.phi;
          goalRadius = p.radius;
        }
      },
      resize: () => {},
      destroy: () => cancelAnimationFrame(animId)
    };
  }

  /**
   * Cria Estúdio 3D WebGL completo em Three.js (Showroom Individual, Hero ou Arena Comparativa 1:1)
   */
  function createStudioStage(container, options) {
    if (!container) return null;
    if (typeof THREE === 'undefined') {
      return createOfflineCanvasStage(container, options);
    }

    const opts = Object.assign(
      {
        mode: 'showroom', // 'showroom' | 'hero' | 'compare'
        autoRotate: false,
        environment: 'dark',
        showHotspots: true
      },
      options || {}
    );

    container.innerHTML = '';
    container.style.position = 'relative';

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    if (THREE.ACESFilmicToneMapping !== undefined) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
    }
    if (THREE.sRGBEncoding !== undefined) {
      renderer.outputEncoding = THREE.sRGBEncoding;
    }

    const initW = Math.max(300, container.clientWidth || 720);
    const initH = Math.max(240, container.clientHeight || 440);
    renderer.setSize(initW, initH);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.cursor = 'grab';
    container.appendChild(renderer.domElement);

    // Camada HTML sobreposta para Hotspots 3D ou Rótulos da Comparação
    const overlayLayer = document.createElement('div');
    overlayLayer.className = 'v3d-overlay-layer';
    container.appendChild(overlayLayer);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, initW / initH, 0.15, 80);

    // Iluminação de Estúdio Automotivo
    const hemiLight = new THREE.HemisphereLight(0xe2e8f0, 0x0f172a, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(6.5, 9.5, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 26;
    const dBounds = opts.mode === 'compare' ? 8.5 : 4.2;
    keyLight.shadow.camera.left = -dBounds;
    keyLight.shadow.camera.right = dBounds;
    keyLight.shadow.camera.top = dBounds;
    keyLight.shadow.camera.bottom = -dBounds;
    keyLight.shadow.bias = -0.0006;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rimLight.position.set(-7, 5, -6);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xfef3c7, 0.45);
    fillLight.position.set(4, 3, -7);
    scene.add(fillLight);

    // Piso do Showroom / Plataforma Giratória e Anel de LED
    const studioGroup = new THREE.Group();
    scene.add(studioGroup);

    const platformRadius = opts.mode === 'compare' ? 7.2 : 3.45;
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0d121d,
      roughness: 0.24,
      metalness: 0.45
    });
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(platformRadius, platformRadius + 0.14, 0.08, 64),
      floorMat
    );
    pedestal.position.y = -0.042;
    pedestal.receiveShadow = true;
    studioGroup.add(pedestal);

    const ringGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const ledRing = new THREE.Mesh(
      new THREE.RingGeometry(platformRadius - 0.05, platformRadius - 0.015, 72),
      ringGlowMat
    );
    ledRing.rotation.x = -Math.PI / 2;
    ledRing.position.y = 0.002;
    studioGroup.add(ledRing);

    // Grade calibrada em metros (1 célula = 1m real — excelente p/ comparar tamanhos!)
    const gridSize = opts.mode === 'compare' ? 14 : 7;
    const gridHelper = new THREE.GridHelper(gridSize, gridSize, 0x1e3a5f, 0x172033);
    gridHelper.position.y = 0.003;
    gridHelper.material.transparent = true;
    gridHelper.material.opacity = opts.mode === 'hero' ? 0.22 : 0.42;
    studioGroup.add(gridHelper);

    // Faixas dinâmicas de velocidade para quando o "Modo Pista" estiver ligado
    const speedLinesGroup = new THREE.Group();
    speedLinesGroup.visible = false;
    const speedLineMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 });
    for (let i = 0; i < 14; i++) {
      const sl = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.025), speedLineMat);
      sl.rotation.x = -Math.PI / 2;
      sl.position.set(((i % 7) - 3) * 1.1, 0.006, i < 7 ? 1.55 : -1.55);
      speedLinesGroup.add(sl);
    }
    studioGroup.add(speedLinesGroup);

    // Mapa de Ambiente Procedural (Reflexo Clearcoat Metálico)
    let currentEnvTex = null;
    function applyEnvironment(envMode) {
      if (currentEnvTex) currentEnvTex.dispose();
      currentEnvTex = window.VeloceCarBuilder.createStudioEnvironment(renderer, envMode);
      scene.environment = currentEnvTex;

      if (envMode === 'light') {
        scene.background = new THREE.Color(0xeef2f8);
        floorMat.color.setHex(0xdbe3ee);
        floorMat.roughness = 0.35;
        ringGlowMat.color.setHex(0x2563eb);
        rimLight.color.setHex(0x60a5fa);
        hemiLight.intensity = 1.05;
      } else if (envMode === 'cyber') {
        scene.background = new THREE.Color(0x060512);
        floorMat.color.setHex(0x09071a);
        floorMat.roughness = 0.16;
        ringGlowMat.color.setHex(0xe879f9);
        rimLight.color.setHex(0x22d3ee);
        hemiLight.intensity = 0.65;
      } else {
        scene.background = opts.mode === 'hero' ? null : new THREE.Color(0x080c14);
        floorMat.color.setHex(0x0d1320);
        floorMat.roughness = 0.22;
        ringGlowMat.color.setHex(0x38bdf8);
        rimLight.color.setHex(0x38bdf8);
        hemiLight.intensity = 0.78;
      }
    }
    applyEnvironment(opts.environment);

    // Controles Orbitais Esféricos Suaves (Sem dependências externas de OrbitControls)
    const initialPreset = opts.mode === 'compare' ? COMPARE_PRESETS.front : CAMERA_PRESETS.front34;
    const camState = {
      theta: initialPreset.theta,
      phi: initialPreset.phi,
      radius: opts.mode === 'hero' ? 5.25 : initialPreset.radius,
      targetY: initialPreset.targetY,
      goalTheta: initialPreset.theta,
      goalPhi: initialPreset.phi,
      goalRadius: opts.mode === 'hero' ? 5.25 : initialPreset.radius,
      goalTargetY: initialPreset.targetY
    };

    let isDragging = false;
    let prevPointer = { x: 0, y: 0 };
    let autoRotate = Boolean(opts.autoRotate);
    let hotspotsVisible = Boolean(opts.showHotspots);
    let trackSpeedActive = false;

    renderer.domElement.addEventListener('pointerdown', (e) => {
      isDragging = true;
      prevPointer = { x: e.clientX, y: e.clientY };
      renderer.domElement.style.cursor = 'grabbing';
      if (activeTooltipEl) activeTooltipEl.classList.add('hidden');
    });

    window.addEventListener('pointerup', () => {
      if (isDragging) {
        isDragging = false;
        renderer.domElement.style.cursor = 'grab';
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - prevPointer.x;
      const dy = e.clientY - prevPointer.y;
      prevPointer = { x: e.clientX, y: e.clientY };

      camState.goalTheta -= dx * 0.0085;
      camState.goalPhi = Math.max(0.22, Math.min(1.49, camState.goalPhi - dy * 0.007));
    });

    renderer.domElement.addEventListener(
      'wheel',
      (e) => {
        if (opts.mode === 'hero') return; // Não intercepta scroll da página no banner inicial
        e.preventDefault();
        const minR = opts.mode === 'compare' ? 4.8 : 2.5;
        const maxR = opts.mode === 'compare' ? 14.5 : 9.2;
        camState.goalRadius = Math.max(minR, Math.min(maxR, camState.goalRadius + e.deltaY * 0.0038));
      },
      { passive: false }
    );

    // Gerenciamento dos veículos instanciados na cena
    const carsContainer = new THREE.Group();
    scene.add(carsContainer);

    let activeBuilders = [];
    let hotspotElements = [];
    let activeTooltipEl = null;

    function clearCars() {
      while (carsContainer.children.length > 0) {
        carsContainer.remove(carsContainer.children[0]);
      }
      activeBuilders = [];
      overlayLayer.innerHTML = '';
      hotspotElements = [];
      activeTooltipEl = null;
    }

    function setupHotspotsUI(builder) {
      overlayLayer.innerHTML = '';
      hotspotElements = [];
      if (opts.mode !== 'showroom') return;

      activeTooltipEl = document.createElement('div');
      activeTooltipEl.className = 'v3d-hotspot-card hidden';
      overlayLayer.appendChild(activeTooltipEl);

      builder.hotspots.forEach((hs, idx) => {
        const pin = document.createElement('button');
        pin.type = 'button';
        pin.className = 'v3d-hotspot-pin';
        pin.innerHTML = `<span class="v3d-pin-dot">${idx + 1}</span><span class="v3d-pin-label">${hs.label}</span>`;
        pin.addEventListener('click', (ev) => {
          ev.stopPropagation();
          activeTooltipEl.innerHTML = `<strong>${hs.label}</strong><p>${hs.detail}</p>`;
          activeTooltipEl.classList.remove('hidden');
        });
        overlayLayer.appendChild(pin);
        hotspotElements.push({ el: pin, worldPos: hs.position });
      });
    }

    function loadVehicle(vehicle, config) {
      if (!vehicle) return;
      clearCars();
      const builder = window.VeloceCarBuilder.buildVehicle3D(vehicle, config || {});
      carsContainer.add(builder.group);
      activeBuilders = [builder];
      trackSpeedActive = Boolean(config && config.wheelsSpinning);
      speedLinesGroup.visible = trackSpeedActive;
      setupHotspotsUI(builder);
    }

    function setCompareVehicles(vehiclesArray) {
      clearCars();
      if (!vehiclesArray || !vehiclesArray.length) return;

      const spacing = vehiclesArray.length === 3 ? 2.55 : 2.85;
      const startZ = -((vehiclesArray.length - 1) * spacing) / 2;

      vehiclesArray.forEach((veh, index) => {
        const builder = window.VeloceCarBuilder.buildVehicle3D(veh, {
          colorId: veh.defaultColor,
          wheelId: veh.defaultWheel,
          headlights: true
        });
        const zPos = startZ + index * spacing;
        builder.group.position.set(0, 0, zPos);
        carsContainer.add(builder.group);
        activeBuilders.push(builder);

        // Etiqueta flutuante 3D acima de cada carro na Arena Comparativa 1:1
        const tag = document.createElement('div');
        tag.className = 'v3d-compare-tag';
        const lenM = (veh.specs.lengthMm / 1000).toFixed(2).replace('.', ',');
        const heiM = (veh.specs.heightMm / 1000).toFixed(2).replace('.', ',');
        tag.innerHTML = `
          <span class="v3d-tag-title">${veh.brand} ${veh.model}</span>
          <span class="v3d-tag-meta">${lenM}m × ${heiM}m • ${veh.specs.powerHp} cv</span>
        `;
        overlayLayer.appendChild(tag);
        hotspotElements.push({
          el: tag,
          worldPos: new THREE.Vector3(0, builder.dimensions.height + 0.36, zPos),
          alwaysVisible: true
        });
      });
    }

    function resize() {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 20 && h > 20) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    }

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => resize());
      ro.observe(container);
    } else {
      window.addEventListener('resize', resize);
    }

    // Loop principal de animação e projeção
    let lastTime = performance.now();
    let rafId = null;
    const tempProjVec = new THREE.Vector3();

    function animate(now) {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Renderiza apenas quando o contêiner está visível na tela (otimização de GPU!)
      if (container.offsetParent === null) return;

      if (autoRotate && !isDragging) {
        camState.goalTheta += dt * 0.34;
      }

      // Interpolação suave (damping) de câmera
      const damp = Math.min(1, dt * 7.5);
      camState.theta += (camState.goalTheta - camState.theta) * damp;
      camState.phi += (camState.goalPhi - camState.phi) * damp;
      camState.radius += (camState.goalRadius - camState.radius) * damp;
      camState.targetY += (camState.goalTargetY - camState.targetY) * damp;

      camera.position.set(
        camState.radius * Math.sin(camState.phi) * Math.cos(camState.theta),
        camState.targetY + camState.radius * Math.cos(camState.phi),
        camState.radius * Math.sin(camState.phi) * Math.sin(camState.theta)
      );
      camera.lookAt(0, camState.targetY, 0);

      // Atualiza animações dos carros (portas e giro das rodas)
      activeBuilders.forEach((b) => b.update(dt));

      // Anima faixas de pista quando as rodas estão girando
      if (trackSpeedActive) {
        speedLinesGroup.children.forEach((line) => {
          line.position.x -= dt * 9.5;
          if (line.position.x < -3.6) line.position.x = 3.6;
        });
      }

      renderer.render(scene, camera);

      // Atualiza posição 2D dos Hotspots / Etiquetas 3D
      if (hotspotElements.length > 0) {
        const cw = container.clientWidth;
        const ch = container.clientHeight;
        hotspotElements.forEach((item) => {
          if (!item.alwaysVisible && !hotspotsVisible) {
            item.el.style.display = 'none';
            return;
          }
          tempProjVec.copy(item.worldPos);
          tempProjVec.project(camera);
          if (tempProjVec.z > 1) {
            item.el.style.display = 'none';
          } else {
            item.el.style.display = '';
            const sx = (tempProjVec.x * 0.5 + 0.5) * cw;
            const sy = (-tempProjVec.y * 0.5 + 0.5) * ch;
            item.el.style.transform = `translate(-50%, -50%) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
          }
        });
      }
    }
    rafId = requestAnimationFrame(animate);

    return {
      loadVehicle: loadVehicle,
      setCompareVehicles: setCompareVehicles,
      resize: resize,

      setPaintColor: function (paintObj) {
        activeBuilders.forEach((b) => b.setPaintColor(paintObj));
      },

      setWheelFinish: function (finishObj) {
        activeBuilders.forEach((b) => b.setWheelFinish(finishObj));
      },

      setHeadlights: function (on) {
        activeBuilders.forEach((b) => b.setHeadlights(on));
      },

      setDoorsOpen: function (open) {
        activeBuilders.forEach((b) => b.setDoorsOpen(open));
      },

      setWheelsSpinning: function (spinning) {
        trackSpeedActive = Boolean(spinning);
        speedLinesGroup.visible = trackSpeedActive;
        activeBuilders.forEach((b) => b.setWheelsSpinning(spinning));
      },

      setAutoRotate: function (rot) {
        autoRotate = Boolean(rot);
      },

      setEnvironmentMode: function (mode) {
        applyEnvironment(mode);
      },

      setHotspotsVisible: function (vis) {
        hotspotsVisible = Boolean(vis);
        if (!vis && activeTooltipEl) activeTooltipEl.classList.add('hidden');
      },

      setCameraPreset: function (presetName, isCompare) {
        const dict = isCompare ? COMPARE_PRESETS : CAMERA_PRESETS;
        const p = dict[presetName];
        if (!p) return;
        // Normaliza ângulo theta atual para caminho mais curto de rotação
        const twoPi = Math.PI * 2;
        camState.theta = ((camState.theta % twoPi) + twoPi) % twoPi;
        camState.goalTheta = p.theta;
        camState.goalPhi = p.phi;
        camState.goalRadius = p.radius;
        camState.goalTargetY = p.targetY;
      },

      destroy: function () {
        cancelAnimationFrame(rafId);
        renderer.dispose();
      }
    };
  }

  return {
    createStudioStage: createStudioStage,
    renderCarCardIllustration: renderCarCardIllustration
  };
})();
