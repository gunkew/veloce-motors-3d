/**
 * VELOCE MOTORS 3D - Controlador Principal da Aplicação
 * Gerencia Navegação SPA, Vitrine, Estúdio 3D, Comparador 1:1 e Módulo Comercial (PDV + CRM/Estoque)
 */

(function () {
  const DATA = window.VELOCE_DATA;
  const STORAGE_KEYS = {
    STOCK: 'veloce_3d_stock_v1',
    SALES: 'veloce_3d_sales_v1'
  };

  // Clientes fictícios prontos para agilizar demonstrações ao vivo em sala de aula
  const DEMO_CUSTOMERS = [
    {
      name: ' Beatriz Cavalcanti Rocha',
      cpf: '418.729.054-62',
      email: 'beatriz.rocha@arquitetura.com.br',
      phone: '(11) 99640-2185',
      city: 'São Paulo - SP'
    },
    {
      name: 'Gustavo Henrique Monteiro',
      cpf: '287.604.918-11',
      email: 'gustavo.monteiro@techbrasil.io',
      phone: '(21) 99812-3304',
      city: 'Rio de Janeiro - RJ'
    },
    {
      name: 'Agropecuária Horizonte Sul S.A.',
      cpf: '24.819.305/0001-84',
      email: 'compras@horizontesul.agr.br',
      phone: '(51) 99315-7740',
      city: 'Porto Alegre - RS'
    }
  ];

  // Estado Global Reativo da Aplicação
  const state = {
    activeView: 'catalog',
    heroCarId: 'porsche-911-carrera-s',

    // Filtros do Catálogo
    searchQuery: '',
    categoryFilter: 'Todos',
    priceFilter: 'all',
    sortBy: 'featured',

    // Estado do Showroom 3D
    showroom: {
      vehicleId: 'porsche-911-carrera-s',
      colorId: 'crimson-red',
      wheelId: 'satin-graphite',
      doorsOpen: false,
      lightsOn: true,
      wheelsSpinning: false,
      autoRotate: false,
      hotspotsVisible: true,
      envMode: 'dark'
    },

    // Estado do Comparador (2 a 3 veículos)
    compareIds: ['porsche-911-carrera-s', 'byd-seal-awd', 'bmw-m3-competition'],
    compareDiffOnly: false,
    compareShowWinners: true,
    compareAutoRotate: false,

    // Estado do Módulo de Vendas (PDV + CRM)
    salesSubtab: 'pdv',
    stockMap: {},
    salesList: [],
    demoCustomerIdx: 0,
    crmSearch: '',
    crmStatusFilter: 'all'
  };

  // Instâncias dos visualizadores 3D
  let heroViewer = null;
  let showroomViewer = null;
  let compareViewer = null;

  // =========================================================================
  // UTILITÁRIOS DE FORMATAÇÃO E PERSISTÊNCIA
  // =========================================================================
  function formatBRL(val) {
    return Number(val || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL'
    });
  }

  function formatBRLShort(val) {
    return Number(val || 0).toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      maximumFractionDigits: 0
    });
  }

  function getVehicleById(id) {
    return DATA.vehicles.find((v) => v.id === id) || DATA.vehicles[0];
  }

  function getStock(vehicleId) {
    if (state.stockMap[vehicleId] !== undefined) {
      return state.stockMap[vehicleId];
    }
    const v = getVehicleById(vehicleId);
    return v ? v.stock : 0;
  }

  function loadPersistedState() {
    try {
      const savedStock = localStorage.getItem(STORAGE_KEYS.STOCK);
      const savedSales = localStorage.getItem(STORAGE_KEYS.SALES);

      if (savedStock) {
        state.stockMap = JSON.parse(savedStock);
      } else {
        resetStockToDefault();
      }

      if (savedSales) {
        state.salesList = JSON.parse(savedSales);
      } else {
        state.salesList = JSON.parse(JSON.stringify(DATA.initialSales));
      }
    } catch (err) {
      resetStockToDefault();
      state.salesList = JSON.parse(JSON.stringify(DATA.initialSales));
    }
  }

  function resetStockToDefault() {
    state.stockMap = {};
    DATA.vehicles.forEach((v) => {
      state.stockMap[v.id] = v.stock;
    });
  }

  function persistState() {
    try {
      localStorage.setItem(STORAGE_KEYS.STOCK, JSON.stringify(state.stockMap));
      localStorage.setItem(STORAGE_KEYS.SALES, JSON.stringify(state.salesList));
    } catch (err) {
      // Ignora caso armazenamento privado bloqueie escrita
    }
  }

  function showToast(message, type) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast-item ${type || 'info'}`;
    toast.innerHTML = `<span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('fade-out');
      setTimeout(() => toast.remove(), 320);
    }, 3400);
  }

  function maskCpfCnpj(value) {
    const digits = value.replace(/\D/g, '').slice(0, 14);
    if (digits.length <= 11) {
      return digits
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    }
    return digits
      .replace(/^(\d{2})(\d)/, '$1.$2')
      .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d)/, '.$1/$2')
      .replace(/(\d{4})(\d)/, '$1-$2');
  }

  function maskPhone(value) {
    const digits = value.replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 10) {
      return digits.replace(/^(\d{2})(\d)/g, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2');
    }
    return digits.replace(/^(\d{2})(\d)/g, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2');
  }

  // =========================================================================
  // NAVEGAÇÃO ENTRE TELAS (SPA)
  // =========================================================================
  function navigateTo(viewName) {
    state.activeView = viewName;

    document.querySelectorAll('.app-view').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `view-${viewName}`);
    });

    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.nav === viewName);
    });

    // Barra flutuante de comparação só aparece no Catálogo
    updateFloatingCompareBar();
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (viewName === 'catalog') {
      renderCatalog();
      if (heroViewer) setTimeout(() => heroViewer.resize(), 60);
    } else if (viewName === 'showroom') {
      ensureShowroomViewer();
      renderShowroomUI();
      setTimeout(() => showroomViewer && showroomViewer.resize(), 60);
    } else if (viewName === 'compare') {
      ensureCompareViewer();
      renderComparisonView();
      setTimeout(() => compareViewer && compareViewer.resize(), 60);
    } else if (viewName === 'sales') {
      renderSalesView();
    }
  }

  function updateHeaderSummary() {
    const totalUnits = Object.values(state.stockMap).reduce((sum, n) => sum + Number(n || 0), 0);
    const activeOrders = state.salesList.filter((s) => s.status !== 'Cancelado').length;
    const headerEl = document.getElementById('header-stock-summary');
    if (headerEl) {
      headerEl.innerHTML = `<span class="pulse-dot"></span><span><strong>${totalUnits}</strong> unid. pátio • <strong>${activeOrders}</strong> vendas</span>`;
    }
    const cmpBadge = document.getElementById('nav-compare-badge');
    if (cmpBadge) cmpBadge.textContent = String(state.compareIds.length);

    const crmBadge = document.getElementById('crm-orders-count');
    if (crmBadge) crmBadge.textContent = String(state.salesList.length);
  }

  // =========================================================================
  // VIEW 1: HERO 3D + VITRINE & CATÁLOGO
  // =========================================================================
  function initHeroSection() {
    const stageEl = document.getElementById('hero-3d-stage');
    if (stageEl && !heroViewer) {
      heroViewer = window.VeloceViewer3D.createStudioStage(stageEl, {
        mode: 'hero',
        autoRotate: true,
        environment: 'dark',
        showHotspots: false
      });
    }
    renderHeroState();
  }

  function renderHeroState() {
    const car = getVehicleById(state.heroCarId);
    const pillsContainer = document.getElementById('hero-car-pills');
    const featuredCars = DATA.vehicles.filter((v) => v.featured);

    if (pillsContainer) {
      pillsContainer.innerHTML = featuredCars
        .map(
          (v) => `
          <button type="button" class="hero-car-pill ${v.id === car.id ? 'active' : ''}" data-herocar="${v.id}">
            <span>${v.brand} ${v.model}</span>
          </button>
        `
        )
        .join('');

      pillsContainer.querySelectorAll('[data-herocar]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.heroCarId = btn.dataset.herocar;
          renderHeroState();
        });
      });
    }

    const titleEl = document.getElementById('hero-stage-title');
    const priceEl = document.getElementById('hero-stage-price');
    const telEl = document.getElementById('hero-car-telemetry');

    if (titleEl) titleEl.textContent = `${car.brand} ${car.model}`;
    if (priceEl) priceEl.textContent = formatBRLShort(car.price);
    if (telEl) {
      telEl.innerHTML = `
        <div class="tel-item"><span>Potência</span><strong>${car.specs.powerHp} cv</strong></div>
        <div class="tel-item"><span>0–100 km/h</span><strong>${String(car.specs.zeroToHundred).replace('.', ',')}s</strong></div>
        <div class="tel-item"><span>Tração</span><strong>${car.specs.drivetrain.split(' ')[0]}</strong></div>
        <div class="tel-item"><span>Propulsão</span><strong>${car.fuel}</strong></div>
      `;
    }

    if (heroViewer) {
      heroViewer.loadVehicle(car, {
        colorId: car.defaultColor,
        wheelId: car.defaultWheel,
        headlights: true
      });
    }
  }

  function getFilteredVehicles() {
    const q = state.searchQuery.trim().toLowerCase();
    return DATA.vehicles
      .filter((v) => {
        if (q) {
          const hay = `${v.brand} ${v.model} ${v.version} ${v.category} ${v.fuel} ${v.specs.engine}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (state.categoryFilter !== 'Todos') {
          if (state.categoryFilter === 'Híbrido' && v.fuel !== 'Híbrido') return false;
          else if (state.categoryFilter === 'Elétrico' && v.fuel !== 'Elétrico') return false;
          else if (
            state.categoryFilter !== 'Híbrido' &&
            state.categoryFilter !== 'Elétrico' &&
            v.category !== state.categoryFilter
          ) {
            return false;
          }
        }
        if (state.priceFilter === 'up350' && v.price > 350000) return false;
        if (state.priceFilter === '350to600' && (v.price <= 350000 || v.price > 600000)) return false;
        if (state.priceFilter === 'above600' && v.price <= 600000) return false;
        return true;
      })
      .sort((a, b) => {
        switch (state.sortBy) {
          case 'price-asc':
            return a.price - b.price;
          case 'price-desc':
            return b.price - a.price;
          case 'power-desc':
            return b.specs.powerHp - a.specs.powerHp;
          case 'accel-asc':
            return a.specs.zeroToHundred - b.specs.zeroToHundred;
          case 'featured':
          default:
            return Number(b.featured) - Number(a.featured) || a.price - b.price;
        }
      });
  }

  function renderCatalog() {
    updateHeaderSummary();
    const list = getFilteredVehicles();
    const countLabel = document.getElementById('catalog-count-label');
    const grid = document.getElementById('catalog-grid');
    if (countLabel) {
      countLabel.textContent = `${list.length} ${list.length === 1 ? 'veículo encontrado' : 'veículos encontrados'}`;
    }
    if (!grid) return;

    if (list.length === 0) {
      grid.innerHTML = `
        <div class="empty-catalog-state">
          <h3>Nenhum veículo encontrado para este filtro</h3>
          <p>Limpe a busca ou altere a faixa de valor para visualizar todo o estoque 3D.</p>
          <button type="button" id="btn-clear-catalog-filters" class="btn btn-glass">Limpar Filtros</button>
        </div>
      `;
      const clearBtn = document.getElementById('btn-clear-catalog-filters');
      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          state.searchQuery = '';
          state.categoryFilter = 'Todos';
          state.priceFilter = 'all';
          document.getElementById('search-input').value = '';
          document.getElementById('price-filter').value = 'all';
          document.querySelectorAll('#category-pills .filter-pill').forEach((p) => {
            p.classList.toggle('active', p.dataset.cat === 'Todos');
          });
          renderCatalog();
        });
      }
      return;
    }

    grid.innerHTML = list
      .map((v) => {
        const stk = getStock(v.id);
        const inCompare = state.compareIds.includes(v.id);
        const estParcel = Math.round((v.price * 0.7 * 0.0308));
        const stockClass = stk === 0 ? 'out' : stk === 1 ? 'low' : 'ok';
        const stockLabel = stk === 0 ? 'Esgotado' : stk === 1 ? 'Última unidade!' : `Estoque: ${stk} un.`;

        return `
          <article class="vehicle-card">
            <div class="card-media" data-open3d="${v.id}" title="Clique para inspecionar em 3D">
              <canvas class="car-card-canvas" data-canvas-car="${v.id}"></canvas>
              <span class="card-top-badge">${v.badge}</span>
              <span class="card-stock-badge ${stockClass}">${stockLabel}</span>
              <span class="card-3d-hint">360° 3D</span>
            </div>

            <div class="card-body">
              <div class="card-meta-line">
                <span class="card-cat">${v.category} • ${v.fuel}</span>
                <span class="card-year">${v.year}</span>
              </div>
              <h3 class="card-title">${v.brand} <span>${v.model}</span></h3>
              <p class="card-version">${v.version}</p>

              <div class="card-specs-strip">
                <div><span>Potência</span><strong>${v.specs.powerHp} cv</strong></div>
                <div><span>0–100</span><strong>${String(v.specs.zeroToHundred).replace('.', ',')}s</strong></div>
                <div><span>Torque</span><strong>${String(v.specs.torqueKgfm).replace('.', ',')} kgfm</strong></div>
              </div>

              <div class="card-price-row">
                <div>
                  <span class="card-price-label">À vista ou financiado</span>
                  <strong class="card-price-val">${formatBRLShort(v.price)}</strong>
                </div>
                <span class="card-parcel-est">~ ${formatBRLShort(estParcel)}/mês*</span>
              </div>

              <div class="card-actions">
                <button type="button" class="btn btn-glass btn-sm" data-open3d="${v.id}">
                  Ver em 3D
                </button>
                <button type="button" class="btn ${inCompare ? 'btn-accent-active' : 'btn-outline'} btn-sm" data-togglecompare="${v.id}">
                  ${inCompare ? '✓ Comparando' : '+ Comparar'}
                </button>
                <button type="button" class="btn btn-primary btn-sm" data-buycar="${v.id}" ${stk === 0 ? 'disabled' : ''}>
                  ${stk === 0 ? 'Sem Estoque' : 'Comprar'}
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    // Renderiza silhueta automotiva vetorial em cada card
    grid.querySelectorAll('canvas[data-canvas-car]').forEach((cvs) => {
      const car = getVehicleById(cvs.dataset.canvasCar);
      window.VeloceViewer3D.renderCarCardIllustration(cvs, car);
    });

    // Eventos dos cards
    grid.querySelectorAll('[data-open3d]').forEach((el) => {
      el.addEventListener('click', () => openVehicleInShowroom(el.dataset.open3d));
    });

    grid.querySelectorAll('[data-togglecompare]').forEach((btn) => {
      btn.addEventListener('click', () => {
        toggleVehicleInCompare(btn.dataset.togglecompare);
        renderCatalog();
      });
    });

    grid.querySelectorAll('[data-buycar]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const car = getVehicleById(btn.dataset.buycar);
        openVehicleInSales(car.id, car.defaultColor, car.defaultWheel);
      });
    });

    updateFloatingCompareBar();
  }

  function toggleVehicleInCompare(vehicleId) {
    const idx = state.compareIds.indexOf(vehicleId);
    if (idx >= 0) {
      if (state.compareIds.length <= 2) {
        showToast('Mantenha pelo menos 2 veículos no comparador para análise lado a lado.', 'warn');
        return;
      }
      state.compareIds.splice(idx, 1);
      showToast('Veículo removido da seleção de comparação.');
    } else {
      if (state.compareIds.length >= 3) {
        // Substitui o último slot automaticamente para fluidez
        state.compareIds[2] = vehicleId;
        showToast('3º slot atualizado no Comparador de Veículos!', 'success');
      } else {
        state.compareIds.push(vehicleId);
        showToast('Veículo adicionado ao Comparador 3D!', 'success');
      }
    }
    updateHeaderSummary();
    updateFloatingCompareBar();
  }

  function updateFloatingCompareBar() {
    const bar = document.getElementById('floating-compare-bar');
    const chipsEl = document.getElementById('fc-selected-chips');
    if (!bar || !chipsEl) return;

    if (state.activeView !== 'catalog' || state.compareIds.length === 0) {
      bar.classList.add('hidden');
      return;
    }

    bar.classList.remove('hidden');
    chipsEl.innerHTML = state.compareIds
      .map((id) => {
        const v = getVehicleById(id);
        return `<span class="fc-chip">${v.brand} ${v.model}</span>`;
      })
      .join('');
  }

  // =========================================================================
  // VIEW 2: SHOWROOM 3D INTERATIVO 360°
  // =========================================================================
  function ensureShowroomViewer() {
    if (showroomViewer) return;
    const stageEl = document.getElementById('showroom-3d-stage');
    if (!stageEl) return;
    showroomViewer = window.VeloceViewer3D.createStudioStage(stageEl, {
      mode: 'showroom',
      autoRotate: state.showroom.autoRotate,
      environment: state.showroom.envMode,
      showHotspots: state.showroom.hotspotsVisible
    });
    loadCurrentCarIntoShowroom();
  }

  function openVehicleInShowroom(vehicleId) {
    const car = getVehicleById(vehicleId);
    state.showroom.vehicleId = car.id;
    state.showroom.colorId = car.defaultColor;
    state.showroom.wheelId = car.defaultWheel;
    state.showroom.doorsOpen = false;
    state.showroom.wheelsSpinning = false;
    navigateTo('showroom');
    loadCurrentCarIntoShowroom();
    renderShowroomUI();
  }

  function loadCurrentCarIntoShowroom() {
    if (!showroomViewer) return;
    const car = getVehicleById(state.showroom.vehicleId);
    showroomViewer.loadVehicle(car, {
      colorId: state.showroom.colorId,
      wheelId: state.showroom.wheelId,
      doorsOpen: state.showroom.doorsOpen,
      headlights: state.showroom.lightsOn,
      wheelsSpinning: state.showroom.wheelsSpinning
    });
    showroomViewer.setHotspotsVisible(state.showroom.hotspotsVisible);
  }

  function renderShowroomUI() {
    const car = getVehicleById(state.showroom.vehicleId);
    const stk = getStock(car.id);

    // Strip superior de troca rápida de veículos
    const stripEl = document.getElementById('showroom-car-strip');
    if (stripEl) {
      stripEl.innerHTML = DATA.vehicles
        .map(
          (v) => `
          <button type="button" class="sr-strip-item ${v.id === car.id ? 'active' : ''}" data-srcar="${v.id}">
            <strong>${v.brand} ${v.model}</strong>
            <span>${v.specs.powerHp} cv • ${formatBRLShort(v.price)}</span>
          </button>
        `
        )
        .join('');

      stripEl.querySelectorAll('[data-srcar]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextCar = getVehicleById(btn.dataset.srcar);
          state.showroom.vehicleId = nextCar.id;
          state.showroom.colorId = nextCar.defaultColor;
          state.showroom.wheelId = nextCar.defaultWheel;
          state.showroom.doorsOpen = false;
          loadCurrentCarIntoShowroom();
          renderShowroomUI();
        });
      });
    }

    // Textos principais
    document.getElementById('sr-car-category').textContent = `${car.category} • ${car.fuel}`;
    const stockEl = document.getElementById('sr-car-stock');
    stockEl.textContent = stk > 0 ? `Disponível (${stk} un.)` : 'Esgotado';
    stockEl.className = `badge-chip ${stk > 0 ? 'stock' : 'danger'}`;

    document.getElementById('sr-car-title').textContent = `${car.brand} ${car.model}`;
    document.getElementById('sr-car-subtitle').textContent = `${car.version} • ${car.year}`;
    document.getElementById('sr-price-display').textContent = formatBRLShort(car.price);
    document.getElementById('sr-installment-hint').textContent = `À vista no PIX c/ 5% OFF (${formatBRLShort(
      car.price * 0.95
    )}) ou financiado em até 60x`;

    // Seletores de Cor da Pintura Clearcoat
    const colorObj = DATA.paintColors.find((c) => c.id === state.showroom.colorId) || DATA.paintColors[0];
    document.getElementById('sr-selected-color-name').textContent = colorObj.name;

    const colorRow = document.getElementById('sr-color-swatches');
    colorRow.innerHTML = DATA.paintColors
      .map(
        (c) => `
        <button
          type="button"
          class="color-swatch ${c.id === state.showroom.colorId ? 'active' : ''}"
          style="background: ${c.hex};"
          title="${c.name}"
          data-srcolor="${c.id}"
        ></button>
      `
      )
      .join('');

    colorRow.querySelectorAll('[data-srcolor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.showroom.colorId = btn.dataset.srcolor;
        const selected = DATA.paintColors.find((c) => c.id === state.showroom.colorId);
        if (showroomViewer) showroomViewer.setPaintColor(selected);
        renderShowroomUI();
      });
    });

    // Seletores de Acabamento de Roda
    const wheelObj = DATA.wheelFinishes.find((w) => w.id === state.showroom.wheelId) || DATA.wheelFinishes[0];
    document.getElementById('sr-selected-wheel-name').textContent = wheelObj.name;

    const wheelRow = document.getElementById('sr-wheel-swatches');
    wheelRow.innerHTML = DATA.wheelFinishes
      .map(
        (w) => `
        <button
          type="button"
          class="wheel-swatch ${w.id === state.showroom.wheelId ? 'active' : ''}"
          data-srwheel="${w.id}"
        >
          <span class="wheel-dot" style="background: ${w.hex};"></span>
          <span>${w.name.split(' ')[0]}</span>
        </button>
      `
      )
      .join('');

    wheelRow.querySelectorAll('[data-srwheel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.showroom.wheelId = btn.dataset.srwheel;
        const selected = DATA.wheelFinishes.find((w) => w.id === state.showroom.wheelId);
        if (showroomViewer) showroomViewer.setWheelFinish(selected);
        renderShowroomUI();
      });
    });

    // Grade de Ficha Técnica Resumida
    document.getElementById('sr-specs-mini').innerHTML = `
      <div class="sr-spec-cell"><span>Potência</span><strong>${car.specs.powerHp} cv</strong></div>
      <div class="sr-spec-cell"><span>Torque</span><strong>${String(car.specs.torqueKgfm).replace('.', ',')} kgfm</strong></div>
      <div class="sr-spec-cell"><span>0 a 100 km/h</span><strong>${String(car.specs.zeroToHundred).replace('.', ',')} s</strong></div>
      <div class="sr-spec-cell"><span>Vel. Máxima</span><strong>${car.specs.topSpeedKmh} km/h</strong></div>
      <div class="sr-spec-cell"><span>Dimensões</span><strong>${(car.specs.lengthMm / 1000).toFixed(2).replace('.', ',')}m × ${(car.specs.widthMm / 1000).toFixed(2).replace('.', ',')}m</strong></div>
      <div class="sr-spec-cell"><span>Porta-Malas</span><strong>${car.specs.trunkLiters} L</strong></div>
    `;

    document.getElementById('sr-features-list').innerHTML = car.features
      .map((f) => `<li>${f}</li>`)
      .join('');

    // Sincroniza estado visual dos botões de ação 3D
    const doorsBtn = document.getElementById('btn-sr-doors');
    doorsBtn.classList.toggle('active', state.showroom.doorsOpen);
    doorsBtn.textContent = state.showroom.doorsOpen ? 'Fechar Portas' : 'Abrir Portas';

    const lightsBtn = document.getElementById('btn-sr-lights');
    lightsBtn.classList.toggle('active', state.showroom.lightsOn);
    lightsBtn.textContent = state.showroom.lightsOn ? 'Faróis LED: ON' : 'Faróis LED: OFF';

    const wheelsBtn = document.getElementById('btn-sr-wheels');
    wheelsBtn.classList.toggle('active', state.showroom.wheelsSpinning);
    wheelsBtn.textContent = state.showroom.wheelsSpinning ? 'Parar Rodas' : 'Modo Pista (Rodas)';

    const rotBtn = document.getElementById('btn-sr-autorotate');
    rotBtn.classList.toggle('active', state.showroom.autoRotate);

    const hsBtn = document.getElementById('btn-sr-hotspots');
    hsBtn.classList.toggle('active', state.showroom.hotspotsVisible);

    const inCompare = state.compareIds.includes(car.id);
    const cmpBtn = document.getElementById('btn-sr-add-compare');
    cmpBtn.textContent = inCompare ? '✓ Já está no Comparador (Ver Comparativo)' : '+ Adicionar ao Comparador';

    const buyBtn = document.getElementById('btn-sr-buy-now');
    buyBtn.disabled = stk === 0;
    buyBtn.textContent = stk === 0 ? 'Veículo Sem Estoque no Pátio' : 'Comprar / Simular esta Configuração';
  }

  // =========================================================================
  // VIEW 3: COMPARADOR DE VEÍCULOS (ARENA 3D 1:1 + FICHA TÉCNICA + VEREDITO)
  // =========================================================================
  function ensureCompareViewer() {
    if (compareViewer) return;
    const stageEl = document.getElementById('compare-3d-stage');
    if (!stageEl) return;
    compareViewer = window.VeloceViewer3D.createStudioStage(stageEl, {
      mode: 'compare',
      autoRotate: state.compareAutoRotate,
      environment: 'dark',
      showHotspots: true
    });
  }

  function renderComparisonView() {
    const comparedCars = state.compareIds.map((id) => getVehicleById(id));

    // 1. Seletores de slots (2 ou 3 carros)
    const slotsEl = document.getElementById('compare-slot-selectors');
    const slotsHTML = [0, 1, 2]
      .map((slotIndex) => {
        const currentCar = comparedCars[slotIndex];
        if (!currentCar && slotIndex === 2) {
          return `
            <div class="compare-slot-card add-slot">
              <span>3º Slot Disponível</span>
              <p>Adicione um terceiro modelo para comparar em escala 3D e ficha técnica.</p>
              <button type="button" id="btn-add-third-compare" class="btn btn-glass btn-sm">
                + Adicionar 3º Veículo
              </button>
            </div>
          `;
        }

        const optionsHTML = DATA.vehicles
          .map(
            (v) =>
              `<option value="${v.id}" ${v.id === currentCar.id ? 'selected' : ''}>${v.brand} ${v.model} (${formatBRLShort(
                v.price
              )})</option>`
          )
          .join('');

        return `
          <div class="compare-slot-card">
            <div class="slot-card-top">
              <span class="slot-badge">Veículo ${slotIndex + 1}</span>
              ${
                state.compareIds.length > 2
                  ? `<button type="button" class="slot-remove-btn" data-removeslot="${slotIndex}" title="Remover coluna">✕</button>`
                  : ''
              }
            </div>
            <select class="slot-select" data-slotindex="${slotIndex}" aria-label="Selecionar veículo ${slotIndex + 1}">
              ${optionsHTML}
            </select>
            <div class="slot-quick-info">
              <strong>${formatBRLShort(currentCar.price)}</strong>
              <span>${currentCar.specs.powerHp} cv • 0-100 em ${String(currentCar.specs.zeroToHundred).replace('.', ',')}s</span>
            </div>
          </div>
        `;
      })
      .join('');

    slotsEl.innerHTML = slotsHTML;

    slotsEl.querySelectorAll('.slot-select').forEach((sel) => {
      sel.addEventListener('change', () => {
        const idx = Number(sel.dataset.slotindex);
        const chosenId = sel.value;
        if (state.compareIds.includes(chosenId) && state.compareIds[idx] !== chosenId) {
          showToast('Este veículo já está selecionado em outra coluna.', 'warn');
          renderComparisonView();
          return;
        }
        state.compareIds[idx] = chosenId;
        updateHeaderSummary();
        renderComparisonView();
      });
    });

    slotsEl.querySelectorAll('[data-removeslot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.removeslot);
        if (state.compareIds.length > 2) {
          state.compareIds.splice(idx, 1);
          updateHeaderSummary();
          renderComparisonView();
        }
      });
    });

    const addThirdBtn = document.getElementById('btn-add-third-compare');
    if (addThirdBtn) {
      addThirdBtn.addEventListener('click', () => {
        const candidate = DATA.vehicles.find((v) => !state.compareIds.includes(v.id));
        if (candidate) {
          state.compareIds.push(candidate.id);
          updateHeaderSummary();
          renderComparisonView();
        }
      });
    }

    // 2. Atualiza Arena 3D 1:1 com os veículos selecionados
    if (compareViewer) {
      compareViewer.setCompareVehicles(comparedCars);
    }

    // 3. Gráfico de Barras Comparativas de Índices (0 a 100)
    renderComparisonScores(comparedCars);

    // 4. Tabela Técnica Completa com Destaques de Vencedor e Filtro de Diferenças
    renderComparisonTable(comparedCars);

    // 5. Veredito Automático de Perfil
    renderComparisonVerdict(comparedCars);
  }

  function renderComparisonScores(cars) {
    const container = document.getElementById('compare-scores-section');
    if (!container) return;

    const palette = ['#38bdf8', '#10b981', '#f59e0b'];
    const metrics = [
      {
        label: 'Desempenho & Aceleração',
        calc: (v) => Math.min(100, Math.round((v.specs.powerHp / 560) * 55 + ((8.5 - v.specs.zeroToHundred) / 5.5) * 45))
      },
      {
        label: 'Eficiência Energética & Autonomia',
        calc: (v) => v.specs.efficiencyScore
      },
      {
        label: 'Espaço de Carga & Entre-eixos',
        calc: (v) => Math.min(100, Math.round((Math.min(v.specs.trunkLiters, 800) / 800) * 60 + ((v.specs.wheelbaseMm - 2350) / 950) * 40))
      },
      {
        label: 'Índice Custo-Potência (cv por R$ 10 mil)',
        calc: (v) => Math.min(100, Math.round(((v.specs.powerHp / (v.price / 10000)) / 18) * 100))
      }
    ];

    container.innerHTML = `
      <div class="scores-legend">
        ${cars
          .map(
            (c, i) => `
          <span class="legend-item">
            <i style="background:${palette[i]}"></i>
            ${c.brand} ${c.model}
          </span>
        `
          )
          .join('')}
      </div>
      <div class="scores-bars-grid">
        ${metrics
          .map(
            (m) => `
          <div class="score-metric-block">
            <span class="metric-title">${m.label}</span>
            ${cars
              .map((c, i) => {
                const score = Math.max(18, m.calc(c));
                return `
                  <div class="score-bar-line">
                    <span class="bar-car-name">${c.model}</span>
                    <div class="bar-track">
                      <div class="bar-fill" style="width:${score}%; background:${palette[i]}"></div>
                    </div>
                    <strong class="bar-num">${score}/100</strong>
                  </div>
                `;
              })
              .join('')}
          </div>
        `
          )
          .join('')}
      </div>
    `;
  }

  function renderComparisonTable(cars) {
    const wrapper = document.getElementById('compare-table-wrapper');
    if (!wrapper) return;

    const rowsSpec = [
      {
        label: 'Preço Sugerido',
        raw: (v) => v.price,
        fmt: (v) => formatBRLShort(v.price),
        better: 'min'
      },
      {
        label: 'Categoria / Propulsão',
        raw: (v) => `${v.category}-${v.fuel}`,
        fmt: (v) => `${v.category} • ${v.fuel}`,
        better: null
      },
      {
        label: 'Motorização',
        raw: (v) => v.specs.engine,
        fmt: (v) => v.specs.engine,
        better: null
      },
      {
        label: 'Potência Máxima',
        raw: (v) => v.specs.powerHp,
        fmt: (v) => `${v.specs.powerHp} cv`,
        better: 'max'
      },
      {
        label: 'Torque Máximo',
        raw: (v) => v.specs.torqueKgfm,
        fmt: (v) => `${String(v.specs.torqueKgfm).replace('.', ',')} kgfm`,
        better: 'max'
      },
      {
        label: 'Aceleração 0 a 100 km/h',
        raw: (v) => v.specs.zeroToHundred,
        fmt: (v) => `${String(v.specs.zeroToHundred).replace('.', ',')} seg`,
        better: 'min'
      },
      {
        label: 'Velocidade Máxima',
        raw: (v) => v.specs.topSpeedKmh,
        fmt: (v) => `${v.specs.topSpeedKmh} km/h`,
        better: 'max'
      },
      {
        label: 'Consumo / Autonomia',
        raw: (v) => v.specs.efficiencyScore,
        fmt: (v) => v.specs.consumptionLabel,
        better: 'max'
      },
      {
        label: 'Transmissão',
        raw: (v) => v.specs.transmission,
        fmt: (v) => v.specs.transmission,
        better: null
      },
      {
        label: 'Tração',
        raw: (v) => v.specs.drivetrain,
        fmt: (v) => v.specs.drivetrain,
        better: null
      },
      {
        label: 'Porta-Malas / Caçamba',
        raw: (v) => v.specs.trunkLiters,
        fmt: (v) => `${v.specs.trunkLiters} litros`,
        better: 'max'
      },
      {
        label: 'Comprimento × Largura × Altura',
        raw: (v) => v.specs.lengthMm,
        fmt: (v) =>
          `${(v.specs.lengthMm / 1000).toFixed(2).replace('.', ',')}m × ${(v.specs.widthMm / 1000)
            .toFixed(2)
            .replace('.', ',')}m × ${(v.specs.heightMm / 1000).toFixed(2).replace('.', ',')}m`,
        better: null
      },
      {
        label: 'Entre-eixos',
        raw: (v) => v.specs.wheelbaseMm,
        fmt: (v) => `${(v.specs.wheelbaseMm / 1000).toFixed(2).replace('.', ',')} m`,
        better: 'max'
      },
      {
        label: 'Peso em Ordem de Marcha',
        raw: (v) => v.specs.weightKg,
        fmt: (v) => `${v.specs.weightKg} kg`,
        better: 'min'
      },
      {
        label: 'Airbags de Série',
        raw: (v) => v.specs.airbags,
        fmt: (v) => `${v.specs.airbags} airbags`,
        better: 'max'
      },
      {
        label: 'Garantia de Fábrica',
        raw: (v) => v.specs.warrantyYears,
        fmt: (v) => `${v.specs.warrantyYears} anos`,
        better: 'max'
      }
    ];

    const filteredRows = rowsSpec.filter((row) => {
      if (!state.compareDiffOnly) return true;
      const values = cars.map((c) => String(row.raw(c)));
      return new Set(values).size > 1;
    });

    wrapper.innerHTML = `
      <table class="compare-table">
        <thead>
          <tr>
            <th>Especificação Técnica</th>
            ${cars
              .map(
                (c) => `
              <th>
                <span class="th-brand">${c.brand}</span>
                <strong class="th-model">${c.model}</strong>
              </th>
            `
              )
              .join('')}
          </tr>
        </thead>
        <tbody>
          ${filteredRows
            .map((row) => {
              const nums = cars.map((c) => Number(row.raw(c)));
              const allIdentical = new Set(cars.map((c) => String(row.raw(c)))).size === 1;
              let bestVal = null;
              if (state.compareShowWinners && row.better && !allIdentical) {
                bestVal = row.better === 'max' ? Math.max(...nums) : Math.min(...nums);
              }

              return `
                <tr>
                  <td class="spec-name-col">${row.label}</td>
                  ${cars
                    .map((c) => {
                      const isWinner = bestVal !== null && Number(row.raw(c)) === bestVal;
                      return `
                        <td class="${isWinner ? 'winner-cell' : ''}">
                          <span>${row.fmt(c)}</span>
                          ${isWinner ? '<em class="win-pill">★ Melhor</em>' : ''}
                        </td>
                      `;
                    })
                    .join('')}
                </tr>
              `;
            })
            .join('')}
          <tr class="compare-cta-row">
            <td class="spec-name-col">Ação Direta</td>
            ${cars
              .map((c) => {
                const stk = getStock(c.id);
                return `
                  <td>
                    <div class="cmp-cell-btns">
                      <button type="button" class="btn btn-glass btn-sm" data-cmp3d="${c.id}">Estúdio 3D</button>
                      <button type="button" class="btn btn-primary btn-sm" data-cmpbuy="${c.id}" ${
                  stk === 0 ? 'disabled' : ''
                }>
                        ${stk === 0 ? 'Sem Estoque' : 'Comprar Este'}
                      </button>
                    </div>
                  </td>
                `;
              })
              .join('')}
          </tr>
        </tbody>
      </table>
    `;

    wrapper.querySelectorAll('[data-cmp3d]').forEach((btn) => {
      btn.addEventListener('click', () => openVehicleInShowroom(btn.dataset.cmp3d));
    });

    wrapper.querySelectorAll('[data-cmpbuy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const car = getVehicleById(btn.dataset.cmpbuy);
        openVehicleInSales(car.id, car.defaultColor, car.defaultWheel);
      });
    });
  }

  function renderComparisonVerdict(cars) {
    const grid = document.getElementById('compare-verdict-grid');
    if (!grid) return;

    const fastest = [...cars].sort((a, b) => a.specs.zeroToHundred - b.specs.zeroToHundred)[0];
    const mostEfficient = [...cars].sort((a, b) => b.specs.efficiencyScore - a.specs.efficiencyScore)[0];
    const biggestSpace = [...cars].sort((a, b) => b.specs.trunkLiters - a.specs.trunkLiters)[0];

    grid.innerHTML = `
      <div class="verdict-card">
        <span class="verdict-tag perf">Escolha Performance Pura</span>
        <h4>${fastest.brand} ${fastest.model}</h4>
        <p>Lidera o comparativo em aceleração (0 a 100 km/h em <strong>${String(fastest.specs.zeroToHundred).replace(
          '.',
          ','
        )}s</strong>) com <strong>${fastest.specs.powerHp} cv</strong> de potência.</p>
      </div>
      <div class="verdict-card">
        <span class="verdict-tag eco">Escolha Eficiência & Custo de Uso</span>
        <h4>${mostEfficient.brand} ${mostEfficient.model}</h4>
        <p>Maior eficiência energética do grupo (${mostEfficient.specs.consumptionLabel}) e <strong>${
      mostEfficient.specs.warrantyYears
    } anos</strong> de garantia.</p>
      </div>
      <div class="verdict-card">
        <span class="verdict-tag space">Escolha Espaço & Versatilidade</span>
        <h4>${biggestSpace.brand} ${biggestSpace.model}</h4>
        <p>Oferece <strong>${biggestSpace.specs.trunkLiters} litros</strong> de capacidade volumétrica e entre-eixos de <strong>${(
      biggestSpace.specs.wheelbaseMm / 1000
    )
      .toFixed(2)
      .replace('.', ',')}m</strong>.</p>
      </div>
    `;
  }

  // =========================================================================
  // VIEW 4: MÓDULO DE VENDAS COMPLETO (PDV CHECKOUT + PAINEL CRM / ESTOQUE)
  // =========================================================================
  function openVehicleInSales(vehicleId, colorId, wheelId) {
    state.salesSubtab = 'pdv';
    navigateTo('sales');

    const vSelect = document.getElementById('sale-vehicle-select');
    const cSelect = document.getElementById('sale-color-select');
    const wSelect = document.getElementById('sale-wheel-select');

    if (vSelect) vSelect.value = vehicleId;
    if (cSelect && colorId) cSelect.value = colorId;
    if (wSelect && wheelId) wSelect.value = wheelId;

    recalculateSaleProposal();
    showToast(`Proposta iniciada para ${getVehicleById(vehicleId).brand} ${getVehicleById(vehicleId).model}`, 'info');
  }

  function switchSalesSubtab(subtab) {
    state.salesSubtab = subtab;
    document.getElementById('tab-btn-pdv').classList.toggle('active', subtab === 'pdv');
    document.getElementById('tab-btn-crm').classList.toggle('active', subtab === 'crm');
    document.getElementById('sales-pdv-panel').classList.toggle('active', subtab === 'pdv');
    document.getElementById('sales-crm-panel').classList.toggle('active', subtab === 'crm');

    if (subtab === 'pdv') {
      populateSalesFormSelects();
      recalculateSaleProposal();
    } else {
      renderCrmDashboard();
    }
  }

  function renderSalesView() {
    updateHeaderSummary();
    populateSalesFormSelects();
    switchSalesSubtab(state.salesSubtab);
  }

  function populateSalesFormSelects() {
    const vSelect = document.getElementById('sale-vehicle-select');
    const cSelect = document.getElementById('sale-color-select');
    const wSelect = document.getElementById('sale-wheel-select');
    const sSelect = document.getElementById('sale-seller-select');
    const optList = document.getElementById('sale-optionals-list');

    if (!vSelect) return;
    const prevVehicle = vSelect.value || state.showroom.vehicleId;
    const prevColor = cSelect.value || state.showroom.colorId;
    const prevWheel = wSelect.value || state.showroom.wheelId;
    const prevSeller = sSelect.value || DATA.sellers[0].id;

    vSelect.innerHTML = DATA.vehicles
      .map((v) => {
        const stk = getStock(v.id);
        return `<option value="${v.id}">${v.brand} ${v.model} — ${formatBRLShort(v.price)} (${
          stk > 0 ? `${stk} un. estoque` : 'ESGOTADO'
        })</option>`;
      })
      .join('');
    vSelect.value = prevVehicle;

    cSelect.innerHTML = DATA.paintColors
      .map((c) => `<option value="${c.id}">${c.name}</option>`)
      .join('');
    cSelect.value = prevColor;

    wSelect.innerHTML = DATA.wheelFinishes
      .map((w) => `<option value="${w.id}">${w.name}</option>`)
      .join('');
    wSelect.value = prevWheel;

    sSelect.innerHTML = DATA.sellers
      .map((s) => `<option value="${s.id}">${s.name} — ${s.role}</option>`)
      .join('');
    sSelect.value = prevSeller;

    if (optList && optList.children.length === 0) {
      optList.innerHTML = DATA.optionalPackages
        .map(
          (pkg) => `
          <label class="optional-item">
            <input type="checkbox" class="chk-optional-pkg" value="${pkg.id}" data-price="${pkg.price}" />
            <div class="opt-info">
              <strong>${pkg.name}</strong>
              <span>${pkg.desc}</span>
            </div>
            <span class="opt-price">+ ${formatBRLShort(pkg.price)}</span>
          </label>
        `
        )
        .join('');

      optList.querySelectorAll('.chk-optional-pkg').forEach((chk) => {
        chk.addEventListener('change', recalculateSaleProposal);
      });
    }
  }

  /**
   * Calcula em tempo real toda a Engenharia Financeira da Proposta (PIX, CDC Tabela Price, Troca e Comissão)
   */
  function getSaleCalculation() {
    const vSelect = document.getElementById('sale-vehicle-select');
    const cSelect = document.getElementById('sale-color-select');
    const wSelect = document.getElementById('sale-wheel-select');
    const sSelect = document.getElementById('sale-seller-select');

    const vehicle = getVehicleById(vSelect ? vSelect.value : DATA.vehicles[0].id);
    const colorObj = DATA.paintColors.find((c) => c.id === (cSelect && cSelect.value)) || DATA.paintColors[0];
    const wheelObj = DATA.wheelFinishes.find((w) => w.id === (wSelect && wSelect.value)) || DATA.wheelFinishes[0];
    const sellerObj = DATA.sellers.find((s) => s.id === (sSelect && sSelect.value)) || DATA.sellers[0];

    // Opcionais selecionados
    const selectedOptionals = [];
    let optionalsTotal = 0;
    document.querySelectorAll('.chk-optional-pkg:checked').forEach((chk) => {
      const pkg = DATA.optionalPackages.find((p) => p.id === chk.value);
      if (pkg) {
        selectedOptionals.push(pkg.name);
        optionalsTotal += pkg.price;
      }
    });

    // Forma de pagamento
    const checkedRadio = document.querySelector('input[name="paymentMethod"]:checked');
    const paymentType = checkedRadio ? checkedRadio.value : 'pix';

    const grossSubtotal = vehicle.price + optionalsTotal;
    const negDiscountPct = Number(document.getElementById('sale-discount-pct').value || 0);
    const pixDiscountPct = paymentType === 'pix' ? 5 : 0;
    const totalDiscountPct = pixDiscountPct + negDiscountPct;
    const discountAmount = grossSubtotal * (totalDiscountPct / 100);
    const finalInvoicePrice = Math.max(0, grossSubtotal - discountAmount);

    // Avaliação de seminovo na troca
    const includeTradeIn = document.getElementById('chk-include-tradein').checked;
    let tradeInCredit = 0;
    let tradeInModel = '';
    if (includeTradeIn) {
      tradeInModel = document.getElementById('tradein-model').value.trim() || 'Seminovo Avaliado';
      const fipeBase = Math.max(0, Number(document.getElementById('tradein-fipe').value || 0));
      const condFactor = Number(document.getElementById('tradein-condition').value || 0.9);
      const km = Math.max(0, Number(document.getElementById('tradein-km').value || 0));
      const kmFactor = km > 80000 ? 0.86 : km > 45000 ? 0.92 : 0.96;
      // Repasse comercial de revenda (~90% ajustado por conservação e km)
      tradeInCredit = Math.min(finalInvoicePrice * 0.85, Math.round(fipeBase * 0.905 * condFactor * kmFactor));
    }

    const netPayable = Math.max(0, finalInvoicePrice - tradeInCredit);

    // Cálculo de Financiamento Tabela Price
    let downPayment = netPayable;
    let installments = 1;
    let installmentValue = netPayable;
    let monthlyRate = 0;
    let paymentLabel = 'PIX À Vista (5% OFF)';

    if (paymentType === 'financing') {
      const downPct = Number(document.getElementById('fin-downpayment-pct').value || 30);
      installments = Number(document.getElementById('fin-installments').value || 36);
      const rateTable = { 12: 0.0099, 24: 0.0112, 36: 0.0119, 48: 0.0124, 60: 0.0129 };
      monthlyRate = rateTable[installments] || 0.0119;

      downPayment = Math.round(netPayable * (downPct / 100));
      const financedPrincipal = Math.max(0, netPayable - downPayment);
      const factor = (monthlyRate * Math.pow(1 + monthlyRate, installments)) / (Math.pow(1 + monthlyRate, installments) - 1);
      installmentValue = financedPrincipal > 0 ? financedPrincipal * factor : 0;
      paymentLabel = `Financiamento CDC (${installments}x)`;
    } else if (paymentType === 'consortium') {
      paymentLabel = 'Carta de Crédito Contemplada';
    }

    // Comissão ajustada (desconto negocial reduz levemente o bônus da comissão)
    const effectiveCommRate = Math.max(0.006, sellerObj.commissionRate - negDiscountPct * 0.0012);
    const commissionValue = finalInvoicePrice * effectiveCommRate;

    return {
      vehicle,
      colorObj,
      wheelObj,
      sellerObj,
      selectedOptionals,
      optionalsTotal,
      paymentType,
      paymentLabel,
      negDiscountPct,
      totalDiscountPct,
      discountAmount,
      finalInvoicePrice,
      includeTradeIn,
      tradeInModel,
      tradeInCredit,
      netPayable,
      downPayment,
      installments,
      installmentValue,
      monthlyRate,
      commissionValue
    };
  }

  function recalculateSaleProposal() {
    const calc = getSaleCalculation();
    const stk = getStock(calc.vehicle.id);

    // Atualiza visibilidade dos painéis condicionais
    document.getElementById('tradein-fields').classList.toggle('hidden', !calc.includeTradeIn);
    document.getElementById('financing-simulator-box').classList.toggle('hidden', calc.paymentType !== 'financing');
    document.getElementById('sale-discount-label').textContent = `${String(calc.negDiscountPct).replace('.', ',')}%`;

    if (calc.includeTradeIn) {
      document.getElementById('tradein-evaluated-display').textContent = formatBRL(calc.tradeInCredit);
    }

    if (calc.paymentType === 'financing') {
      const downPct = document.getElementById('fin-downpayment-pct').value;
      document.getElementById('fin-downpayment-label').textContent = `${downPct}%`;
      document.getElementById('fin-downpayment-val').textContent = `Entrada em dinheiro: ${formatBRL(calc.downPayment)}`;
      const financedAmount = Math.max(0, calc.netPayable - calc.downPayment);
      document.getElementById('fin-parcel-highlight').innerHTML = `
        <div>
          <span>Valor Financiado: <strong>${formatBRL(financedAmount)}</strong></span>
          <small>Taxa ${(calc.monthlyRate * 100).toFixed(2).replace('.', ',')}% a.m. • Tabela Price</small>
        </div>
        <div class="fin-big-parcel">
          ${calc.installments}x de <strong>${formatBRL(calc.installmentValue)}</strong>
        </div>
      `;
    }

    // Ilustração ao vivo no card lateral de resumo com a cor escolhida!
    const sumCanvas = document.getElementById('sale-summary-canvas');
    if (sumCanvas) {
      window.VeloceViewer3D.renderCarCardIllustration(sumCanvas, calc.vehicle, calc.colorObj.hex);
    }

    const stockPill = document.getElementById('sale-stock-indicator');
    stockPill.textContent = stk > 0 ? `Em estoque: ${stk} un.` : 'Sem Estoque';
    stockPill.className = `summary-stock-pill ${stk > 0 ? 'ok' : 'out'}`;

    document.getElementById('sum-car-title').textContent = `${calc.vehicle.brand} ${calc.vehicle.model}`;
    document.getElementById('sum-car-config').textContent = `${calc.colorObj.name} • Rodas ${calc.wheelObj.name}`;
    document.getElementById('sum-base-price').textContent = formatBRL(calc.vehicle.price);
    document.getElementById('sum-optionals-price').textContent = `+ ${formatBRL(calc.optionalsTotal)}`;
    document.getElementById('sum-discount-price').textContent = `- ${formatBRL(calc.discountAmount)} (${String(
      calc.totalDiscountPct
    ).replace('.', ',')}%)`;
    document.getElementById('sum-final-price').textContent = formatBRL(calc.finalInvoicePrice);

    const tradeRow = document.getElementById('sum-tradein-row');
    tradeRow.style.display = calc.includeTradeIn ? 'flex' : 'none';
    document.getElementById('sum-tradein-credit').textContent = `- ${formatBRL(calc.tradeInCredit)}`;

    document.getElementById('sum-net-payable').textContent = formatBRL(calc.netPayable);

    const payDetailEl = document.getElementById('sum-payment-detail');
    if (calc.paymentType === 'financing') {
      payDetailEl.textContent = `Entrada de ${formatBRL(calc.downPayment)} + ${calc.installments}x de ${formatBRL(
        calc.installmentValue
      )}`;
    } else if (calc.paymentType === 'pix') {
      payDetailEl.textContent = `Liquidação imediata via PIX com 5% de desconto incluso`;
    } else {
      payDetailEl.textContent = `Faturamento via Carta de Crédito Contemplada`;
    }

    document.getElementById('sum-commission-info').textContent = `${formatBRL(calc.commissionValue)} (${calc.sellerObj.name.split(' ')[0]})`;

    const submitBtn = document.getElementById('btn-submit-sale');
    submitBtn.disabled = stk <= 0;
    submitBtn.textContent =
      stk <= 0 ? 'Estoque Esgotado (Reponha na aba Gestão)' : 'Finalizar Venda e Emitir Contrato';
  }

  function handleSaleSubmit(ev) {
    ev.preventDefault();
    const calc = getSaleCalculation();
    const stk = getStock(calc.vehicle.id);

    if (stk <= 0) {
      showToast('Este veículo está sem unidades em estoque! Reponha no Painel Comercial.', 'error');
      return;
    }

    const custName = document.getElementById('cust-name').value.trim();
    const custCpf = document.getElementById('cust-cpf').value.trim();
    const custEmail = document.getElementById('cust-email').value.trim();
    const custPhone = document.getElementById('cust-phone').value.trim();
    const custCity = document.getElementById('cust-city').value.trim();
    const deliveryType = document.getElementById('sale-delivery-select').value;

    if (!custName || custCpf.length < 11 || !custEmail || !custPhone || !custCity) {
      showToast('Preencha todos os dados obrigatórios do comprador (ou clique em "Preencher Cliente Exemplo").', 'warn');
      document.getElementById('cust-name').focus();
      return;
    }

    // Gera número sequencial do pedido e data atual formatada
    const nextNum = 1045 + state.salesList.length;
    const now = new Date();
    const dateStr =
      now.toLocaleDateString('pt-BR') +
      ' ' +
      now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

    const newOrder = {
      id: `VND-2026-${nextNum}`,
      createdAt: dateStr,
      customerName: custName,
      customerCpf: custCpf,
      customerEmail: custEmail,
      customerPhone: custPhone,
      customerCity: custCity,
      vehicleId: calc.vehicle.id,
      vehicleTitle: `${calc.vehicle.brand} ${calc.vehicle.model}`,
      colorName: calc.colorObj.name,
      wheelName: calc.wheelObj.name,
      optionals: calc.selectedOptionals,
      vehicleBasePrice: calc.vehicle.price,
      optionalsTotal: calc.optionalsTotal,
      discountAmount: calc.discountAmount,
      tradeInModel: calc.includeTradeIn ? calc.tradeInModel : '',
      tradeInValue: calc.includeTradeIn ? calc.tradeInCredit : 0,
      finalPrice: calc.finalInvoicePrice,
      netPayableAfterTrade: calc.netPayable,
      paymentMethod: calc.paymentLabel,
      downPayment: calc.downPayment,
      installments: calc.installments,
      installmentValue: calc.installmentValue,
      sellerName: calc.sellerObj.name,
      commissionValue: calc.commissionValue,
      deliveryType: deliveryType,
      status: calc.paymentType === 'financing' ? 'Aprovado' : 'Faturado'
    };

    // Baixa automática de estoque e gravação no CRM
    state.stockMap[calc.vehicle.id] = Math.max(0, stk - 1);
    state.salesList.unshift(newOrder);
    persistState();
    updateHeaderSummary();
    populateSalesFormSelects();
    recalculateSaleProposal();

    showToast(`Venda ${newOrder.id} concluída com sucesso! Estoque atualizado.`, 'success');
    openInvoiceModal(newOrder);
  }

  // =========================================================================
  // PAINEL DE GESTÃO COMERCIAL, PEDIDOS & ESTOQUE (CRM / ERP)
  // =========================================================================
  function renderCrmDashboard() {
    updateHeaderSummary();
    const validSales = state.salesList.filter((s) => s.status !== 'Cancelado');
    const billedRevenue = validSales.reduce((acc, s) => acc + Number(s.finalPrice || 0), 0);
    const totalCommission = validSales.reduce((acc, s) => acc + Number(s.commissionValue || 0), 0);
    const avgTicket = validSales.length > 0 ? billedRevenue / validSales.length : 0;

    // 1. KPIs Executivos
    document.getElementById('crm-kpi-grid').innerHTML = `
      <div class="kpi-card">
        <span class="kpi-label">Faturamento Bruto Acumulado</span>
        <strong class="kpi-value accent">${formatBRLShort(billedRevenue)}</strong>
        <small>Soma de contratos faturados e aprovados</small>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Veículos Comercializados</span>
        <strong class="kpi-value">${validSales.length} unid.</strong>
        <small>${state.salesList.length} propostas registradas no total</small>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Ticket Médio por Operação</span>
        <strong class="kpi-value">${formatBRLShort(avgTicket)}</strong>
        <small>Incluindo pacotes de opcionais Veloce</small>
      </div>
      <div class="kpi-card">
        <span class="kpi-label">Comissões da Equipe Comercial</span>
        <strong class="kpi-value emerald">${formatBRL(totalCommission)}</strong>
        <small>Repasse calculado por consultor</small>
      </div>
    `;

    // 2. Meta Mensal & Mix por Forma de Pagamento
    const monthlyGoal = 3000000;
    const goalPct = Math.min(100, Math.round((billedRevenue / monthlyGoal) * 100));
    document.getElementById('crm-goal-box').innerHTML = `
      <div class="goal-head">
        <span>Meta da Concessionária (Outubro/2026): <strong>${formatBRLShort(monthlyGoal)}</strong></span>
        <strong>${goalPct}% atingido</strong>
      </div>
      <div class="goal-track">
        <div class="goal-fill" style="width:${goalPct}%"></div>
      </div>
    `;

    const pixCount = validSales.filter((s) => s.paymentMethod.includes('PIX')).length;
    const finCount = validSales.filter((s) => s.paymentMethod.includes('Financiamento')).length;
    const consCount = validSales.length - pixCount - finCount;
    const denom = Math.max(1, validSales.length);

    document.getElementById('crm-payment-breakdown').innerHTML = `
      <div class="mix-row">
        <span>PIX / À Vista (${pixCount})</span>
        <div class="mix-bar"><i style="width:${Math.round((pixCount / denom) * 100)}%; background:#10b981"></i></div>
        <strong>${Math.round((pixCount / denom) * 100)}%</strong>
      </div>
      <div class="mix-row">
        <span>Financiamento CDC (${finCount})</span>
        <div class="mix-bar"><i style="width:${Math.round((finCount / denom) * 100)}%; background:#38bdf8"></i></div>
        <strong>${Math.round((finCount / denom) * 100)}%</strong>
      </div>
      <div class="mix-row">
        <span>Consórcio / Carta (${consCount})</span>
        <div class="mix-bar"><i style="width:${Math.round((consCount / denom) * 100)}%; background:#f59e0b"></i></div>
        <strong>${Math.round((consCount / denom) * 100)}%</strong>
      </div>
    `;

    // 3. Controle Rápido de Estoque do Pátio
    const stockListEl = document.getElementById('crm-stock-list');
    stockListEl.innerHTML = DATA.vehicles
      .map((v) => {
        const stk = getStock(v.id);
        return `
          <div class="stock-row-item">
            <div>
              <strong>${v.brand} ${v.model}</strong>
              <span>${formatBRLShort(v.price)}</span>
            </div>
            <div class="stock-row-right">
              <span class="stk-pill ${stk === 0 ? 'zero' : ''}">${stk} un.</span>
              <button type="button" class="btn btn-glass btn-xs" data-restock="${v.id}">+1 Repor</button>
            </div>
          </div>
        `;
      })
      .join('');

    stockListEl.querySelectorAll('[data-restock]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.restock;
        state.stockMap[id] = getStock(id) + 1;
        persistState();
        renderCrmDashboard();
        showToast(`+1 unidade adicionada ao estoque de ${getVehicleById(id).model}!`, 'success');
      });
    });

    // 4. Tabela de Pedidos e Contratos
    const q = state.crmSearch.trim().toLowerCase();
    const filteredOrders = state.salesList.filter((ord) => {
      if (state.crmStatusFilter !== 'all' && ord.status !== state.crmStatusFilter) return false;
      if (q) {
        const hay = `${ord.id} ${ord.customerName} ${ord.customerCpf} ${ord.vehicleTitle} ${ord.sellerName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const tbody = document.getElementById('crm-orders-tbody');
    if (filteredOrders.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty-td">Nenhum pedido encontrado para este filtro.</td></tr>`;
      return;
    }

    tbody.innerHTML = filteredOrders
      .map((ord) => {
        const netVal = ord.netPayableAfterTrade !== undefined ? ord.netPayableAfterTrade : ord.finalPrice;
        const stClass =
          ord.status === 'Faturado'
            ? 'st-billed'
            : ord.status === 'Aprovado'
            ? 'st-approved'
            : ord.status === 'Em Análise'
            ? 'st-pending'
            : 'st-canceled';

        return `
          <tr>
            <td>
              <strong>${ord.id}</strong>
              <small>${ord.createdAt}</small>
            </td>
            <td>
              <strong>${ord.customerName}</strong>
              <small>${ord.customerCpf} • ${ord.customerCity}</small>
            </td>
            <td>
              <strong>${ord.vehicleTitle}</strong>
              <small>${ord.colorName}</small>
            </td>
            <td>
              <strong>${formatBRLShort(ord.finalPrice)}</strong>
              ${
                ord.tradeInValue > 0
                  ? `<small class="trade-note">Troca: -${formatBRLShort(ord.tradeInValue)} (Saldo ${formatBRLShort(
                      netVal
                    )})</small>`
                  : `<small>Sem troca</small>`
              }
            </td>
            <td>
              <span>${ord.paymentMethod}</span>
              ${
                ord.installments > 1
                  ? `<small>${ord.installments}x ${formatBRLShort(ord.installmentValue)}</small>`
                  : `<small>Liquidação integral</small>`
              }
            </td>
            <td>
              <span>${ord.sellerName}</span>
              <small>Com.: ${formatBRL(ord.commissionValue)}</small>
            </td>
            <td><span class="status-pill ${stClass}">${ord.status}</span></td>
            <td>
              <div class="table-actions">
                <button type="button" class="btn btn-glass btn-xs" data-vieworder="${ord.id}">Contrato</button>
                ${
                  ord.status !== 'Faturado' && ord.status !== 'Cancelado'
                    ? `<button type="button" class="btn btn-primary btn-xs" data-billorder="${ord.id}">Faturar</button>`
                    : ''
                }
                ${
                  ord.status !== 'Cancelado'
                    ? `<button type="button" class="btn btn-outline btn-xs danger-text" data-cancelorder="${ord.id}">Estornar</button>`
                    : ''
                }
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    tbody.querySelectorAll('[data-vieworder]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const order = state.salesList.find((o) => o.id === btn.dataset.vieworder);
        if (order) openInvoiceModal(order);
      });
    });

    tbody.querySelectorAll('[data-billorder]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const order = state.salesList.find((o) => o.id === btn.dataset.billorder);
        if (order) {
          order.status = 'Faturado';
          persistState();
          renderCrmDashboard();
          showToast(`Pedido ${order.id} faturado com sucesso!`, 'success');
        }
      });
    });

    tbody.querySelectorAll('[data-cancelorder]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const order = state.salesList.find((o) => o.id === btn.dataset.cancelorder);
        if (order && order.status !== 'Cancelado') {
          order.status = 'Cancelado';
          state.stockMap[order.vehicleId] = getStock(order.vehicleId) + 1;
          persistState();
          renderCrmDashboard();
          showToast(`Pedido ${order.id} cancelado e +1 unidade devolvida ao estoque.`, 'warn');
        }
      });
    });
  }

  // =========================================================================
  // MODAL DE CONTRATO / PROPOSTA / NOTA DE PEDIDO IMPRIMÍVEL
  // =========================================================================
  function generateQrSvgMarkup(seedText) {
    // Gera matriz visual determinística estilo QR Code para validação/PIX na nota
    let hash = 0;
    for (let i = 0; i < seedText.length; i++) {
      hash = (hash << 5) - hash + seedText.charCodeAt(i);
      hash |= 0;
    }
    let rects = '';
    const size = 11;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const isCorner = (x < 3 && y < 3) || (x >= size - 3 && y < 3) || (x < 3 && y >= size - 3);
        const bit = ((hash >> ((x * 3 + y * 7) % 28)) & 1) === 1;
        if (isCorner || bit) {
          rects += `<rect x="${x * 8}" y="${y * 8}" width="7" height="7" fill="#0f172a" />`;
        }
      }
    }
    return `<svg viewBox="0 0 88 88" width="84" height="84" aria-label="QR Code Verificação">${rects}</svg>`;
  }

  function openInvoiceModal(order) {
    const modal = document.getElementById('invoice-modal');
    const paper = document.getElementById('invoice-printable-area');
    if (!modal || !paper) return;

    const netPayable = order.netPayableAfterTrade !== undefined ? order.netPayableAfterTrade : order.finalPrice;
    const simulatedChassis = `9BW${order.id.replace(/\D/g, '')}BR2026X89`;

    paper.innerHTML = `
      <div class="inv-header">
        <div>
          <h2>VELOCE MOTORS 3D S.A.</h2>
          <p>CNPJ: 42.819.300/0001-10 • Av. Europa, 1850 - Jardim Europa, São Paulo/SP</p>
          <p>Contrato de Compra e Venda de Veículo Automotor & Nota de Pedido</p>
        </div>
        <div class="inv-order-box">
          <span>Nº DO PEDIDO OFICIAL</span>
          <strong>${order.id}</strong>
          <small>Emissão: ${order.createdAt}</small>
          <span class="inv-status-tag">${order.status.toUpperCase()}</span>
        </div>
      </div>

      <div class="inv-grid-2">
        <div class="inv-section">
          <h4>1. IDENTIFICAÇÃO DO COMPRADOR</h4>
          <p><strong>Nome / Razão Social:</strong> ${order.customerName}</p>
          <p><strong>CPF / CNPJ:</strong> ${order.customerCpf}</p>
          <p><strong>E-mail:</strong> ${order.customerEmail} • <strong>Tel:</strong> ${order.customerPhone}</p>
          <p><strong>Cidade / UF:</strong> ${order.customerCity}</p>
        </div>
        <div class="inv-section">
          <h4>2. DADOS DO VEÍCULO & LOGÍSTICA</h4>
          <p><strong>Modelo:</strong> ${order.vehicleTitle} (0km • 2026/2026)</p>
          <p><strong>Pintura / Rodas:</strong> ${order.colorName} • ${order.wheelName}</p>
          <p><strong>Chassi Reservado:</strong> ${simulatedChassis}</p>
          <p><strong>Entrega:</strong> ${order.deliveryType}</p>
        </div>
      </div>

      <div class="inv-section">
        <h4>3. DISCRIMINAÇÃO FINANCEIRA DA OPERAÇÃO</h4>
        <table class="inv-fin-table">
          <tbody>
            <tr>
              <td>Valor Tabela do Veículo Zero Km</td>
              <td>${formatBRL(order.vehicleBasePrice)}</td>
            </tr>
            <tr>
              <td>Pacotes Opcionais (${order.optionals && order.optionals.length ? order.optionals.join(', ') : 'Nenhum pacote adicional'})</td>
              <td>+ ${formatBRL(order.optionalsTotal)}</td>
            </tr>
            <tr>
              <td>Desconto Comercial / Bonificação À Vista</td>
              <td>- ${formatBRL(order.discountAmount)}</td>
            </tr>
            <tr class="inv-bold-row">
              <td>VALOR TOTAL FATURADO EM NOTA FISCAL</td>
              <td>${formatBRL(order.finalPrice)}</td>
            </tr>
            ${
              order.tradeInValue > 0
                ? `
              <tr>
                <td>Abatimento de Seminovo na Troca (${order.tradeInModel})</td>
                <td>- ${formatBRL(order.tradeInValue)}</td>
              </tr>
            `
                : ''
            }
            <tr class="inv-highlight-row">
              <td>SALDO LÍQUIDO A PAGAR (${order.paymentMethod})</td>
              <td>${formatBRL(netPayable)}</td>
            </tr>
          </tbody>
        </table>

        <p class="inv-pay-summary">
          <strong>Condição de Liquidação:</strong>
          ${
            order.installments > 1
              ? `Entrada de ${formatBRL(order.downPayment)} + ${order.installments} parcelas mensais fixas de ${formatBRL(
                  order.installmentValue
                )} (CDC Tabela Price).`
              : `Pagamento integral de ${formatBRL(netPayable)} via ${order.paymentMethod}.`
          }
          • <strong>Consultor Responsável:</strong> ${order.sellerName}
        </p>
      </div>

      <div class="inv-footer-row">
        <div class="inv-qr-box">
          ${generateQrSvgMarkup(order.id + order.customerCpf)}
          <div>
            <strong>Autenticação Digital & PIX Veloce</strong>
            <small>Hash: ${simulatedChassis}-AUTH • Chave CNPJ: 42.819.300/0001-10</small>
          </div>
        </div>

        <div class="inv-signatures">
          <div class="sig-line">
            <span>_________________________________________</span>
            <small>${order.customerName} (Comprador)</small>
          </div>
          <div class="sig-line">
            <span>_________________________________________</span>
            <small>${order.sellerName} (Veloce Motors S.A.)</small>
          </div>
        </div>
      </div>
    `;

    modal.classList.remove('hidden');
  }

  // =========================================================================
  // REGISTRO DE EVENTOS DA INTERFACE
  // =========================================================================
  function bindEvents() {
    // Navegação Global (Header + Footer)
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', () => navigateTo(el.dataset.nav));
    });

    // CTAs do Hero
    document.getElementById('btn-hero-open-showroom').addEventListener('click', () => {
      openVehicleInShowroom(state.heroCarId);
    });
    document.getElementById('btn-hero-open-compare').addEventListener('click', () => {
      navigateTo('compare');
    });
    document.getElementById('btn-hero-open-sales').addEventListener('click', () => {
      const car = getVehicleById(state.heroCarId);
      openVehicleInSales(car.id, car.defaultColor, car.defaultWheel);
    });

    // Filtros do Catálogo
    document.getElementById('search-input').addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderCatalog();
    });

    document.querySelectorAll('#category-pills .filter-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        state.categoryFilter = pill.dataset.cat;
        document.querySelectorAll('#category-pills .filter-pill').forEach((p) => {
          p.classList.toggle('active', p === pill);
        });
        renderCatalog();
      });
    });

    document.getElementById('price-filter').addEventListener('change', (e) => {
      state.priceFilter = e.target.value;
      renderCatalog();
    });

    document.getElementById('sort-select').addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      renderCatalog();
    });

    // Barra Flutuante de Comparação
    document.getElementById('btn-fc-open').addEventListener('click', () => navigateTo('compare'));
    document.getElementById('btn-fc-clear').addEventListener('click', () => {
      state.compareIds = [DATA.vehicles[0].id, DATA.vehicles[1].id];
      updateHeaderSummary();
      renderCatalog();
      showToast('Seleção restaurada para dupla padrão.');
    });

    // Controles do Showroom 3D
    document.querySelectorAll('#sr-cam-buttons [data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#sr-cam-buttons .dock-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (showroomViewer) showroomViewer.setCameraPreset(btn.dataset.cam, false);
      });
    });

    document.querySelectorAll('#sr-env-buttons [data-env]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.showroom.envMode = btn.dataset.env;
        document.querySelectorAll('#sr-env-buttons .env-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (showroomViewer) showroomViewer.setEnvironmentMode(state.showroom.envMode);
      });
    });

    document.getElementById('btn-sr-doors').addEventListener('click', () => {
      state.showroom.doorsOpen = !state.showroom.doorsOpen;
      if (showroomViewer) showroomViewer.setDoorsOpen(state.showroom.doorsOpen);
      renderShowroomUI();
    });

    document.getElementById('btn-sr-lights').addEventListener('click', () => {
      state.showroom.lightsOn = !state.showroom.lightsOn;
      if (showroomViewer) showroomViewer.setHeadlights(state.showroom.lightsOn);
      renderShowroomUI();
    });

    document.getElementById('btn-sr-wheels').addEventListener('click', () => {
      state.showroom.wheelsSpinning = !state.showroom.wheelsSpinning;
      if (showroomViewer) showroomViewer.setWheelsSpinning(state.showroom.wheelsSpinning);
      renderShowroomUI();
    });

    document.getElementById('btn-sr-autorotate').addEventListener('click', () => {
      state.showroom.autoRotate = !state.showroom.autoRotate;
      if (showroomViewer) showroomViewer.setAutoRotate(state.showroom.autoRotate);
      renderShowroomUI();
    });

    document.getElementById('btn-sr-hotspots').addEventListener('click', () => {
      state.showroom.hotspotsVisible = !state.showroom.hotspotsVisible;
      if (showroomViewer) showroomViewer.setHotspotsVisible(state.showroom.hotspotsVisible);
      renderShowroomUI();
    });

    document.getElementById('btn-sr-buy-now').addEventListener('click', () => {
      openVehicleInSales(state.showroom.vehicleId, state.showroom.colorId, state.showroom.wheelId);
    });

    document.getElementById('btn-sr-add-compare').addEventListener('click', () => {
      if (state.compareIds.includes(state.showroom.vehicleId)) {
        navigateTo('compare');
      } else {
        toggleVehicleInCompare(state.showroom.vehicleId);
        renderShowroomUI();
      }
    });

    // Controles da Tela de Comparação
    document.querySelectorAll('#compare-presets [data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.compareIds = btn.dataset.preset.split(',');
        updateHeaderSummary();
        renderComparisonView();
        showToast('Cenário comparativo carregado na Arena 3D!', 'info');
      });
    });

    document.querySelectorAll('#cmp-cam-buttons [data-cmpcam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#cmp-cam-buttons [data-cmpcam]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        if (compareViewer) compareViewer.setCameraPreset(btn.dataset.cmpcam, true);
      });
    });

    document.getElementById('btn-cmp-autorotate').addEventListener('click', (e) => {
      state.compareAutoRotate = !state.compareAutoRotate;
      e.currentTarget.classList.toggle('active', state.compareAutoRotate);
      if (compareViewer) compareViewer.setAutoRotate(state.compareAutoRotate);
    });

    document.getElementById('chk-diff-only').addEventListener('change', (e) => {
      state.compareDiffOnly = e.target.checked;
      renderComparisonTable(state.compareIds.map((id) => getVehicleById(id)));
    });

    document.getElementById('chk-show-winners').addEventListener('change', (e) => {
      state.compareShowWinners = e.target.checked;
      renderComparisonTable(state.compareIds.map((id) => getVehicleById(id)));
    });

    // Controles do Módulo de Vendas (PDV + CRM)
    document.getElementById('tab-btn-pdv').addEventListener('click', () => switchSalesSubtab('pdv'));
    document.getElementById('tab-btn-crm').addEventListener('click', () => switchSalesSubtab('crm'));
    document.getElementById('btn-crm-new-sale').addEventListener('click', () => switchSalesSubtab('pdv'));

    document.getElementById('sale-vehicle-select').addEventListener('change', (e) => {
      const car = getVehicleById(e.target.value);
      document.getElementById('sale-color-select').value = car.defaultColor;
      document.getElementById('sale-wheel-select').value = car.defaultWheel;
      recalculateSaleProposal();
    });

    [
      'sale-color-select',
      'sale-wheel-select',
      'sale-seller-select',
      'chk-include-tradein',
      'tradein-model',
      'tradein-year',
      'tradein-km',
      'tradein-condition',
      'tradein-fipe',
      'fin-downpayment-pct',
      'fin-installments',
      'sale-discount-pct'
    ].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', recalculateSaleProposal);
        el.addEventListener('change', recalculateSaleProposal);
      }
    });

    document.querySelectorAll('input[name="paymentMethod"]').forEach((rad) => {
      rad.addEventListener('change', () => {
        document.querySelectorAll('#sale-payment-methods .pay-card').forEach((lbl) => {
          lbl.classList.toggle('active', lbl.contains(rad) && rad.checked);
        });
        recalculateSaleProposal();
      });
    });

    document.getElementById('btn-sale-preview-3d').addEventListener('click', () => {
      state.showroom.vehicleId = document.getElementById('sale-vehicle-select').value;
      state.showroom.colorId = document.getElementById('sale-color-select').value;
      state.showroom.wheelId = document.getElementById('sale-wheel-select').value;
      navigateTo('showroom');
      loadCurrentCarIntoShowroom();
      renderShowroomUI();
    });

    // Máscaras de CPF/CNPJ e Telefone + Botão Preencher Cliente Exemplo
    document.getElementById('cust-cpf').addEventListener('input', (e) => {
      e.target.value = maskCpfCnpj(e.target.value);
    });
    document.getElementById('cust-phone').addEventListener('input', (e) => {
      e.target.value = maskPhone(e.target.value);
    });

    document.getElementById('btn-fill-demo-customer').addEventListener('click', () => {
      const sample = DEMO_CUSTOMERS[state.demoCustomerIdx % DEMO_CUSTOMERS.length];
      state.demoCustomerIdx++;
      document.getElementById('cust-name').value = sample.name.trim();
      document.getElementById('cust-cpf').value = sample.cpf;
      document.getElementById('cust-email').value = sample.email;
      document.getElementById('cust-phone').value = sample.phone;
      document.getElementById('cust-city').value = sample.city;
      showToast('Dados de cliente demonstrativo preenchidos!', 'info');
    });

    document.getElementById('sales-form').addEventListener('submit', handleSaleSubmit);

    // Filtros e Reset do Painel CRM
    document.getElementById('crm-search-input').addEventListener('input', (e) => {
      state.crmSearch = e.target.value;
      renderCrmDashboard();
    });

    document.getElementById('crm-status-filter').addEventListener('change', (e) => {
      state.crmStatusFilter = e.target.value;
      renderCrmDashboard();
    });

    document.getElementById('btn-reset-demo').addEventListener('click', () => {
      resetStockToDefault();
      state.salesList = JSON.parse(JSON.stringify(DATA.initialSales));
      persistState();
      updateHeaderSummary();
      renderCrmDashboard();
      showToast('Estoque e histórico restaurados para os dados originais da apresentação!', 'success');
    });

    // Ações do Modal de Contrato / Recibo
    document.getElementById('btn-close-invoice').addEventListener('click', () => {
      document.getElementById('invoice-modal').classList.add('hidden');
    });
    document.getElementById('invoice-modal').addEventListener('click', (e) => {
      if (e.target.id === 'invoice-modal') {
        document.getElementById('invoice-modal').classList.add('hidden');
      }
    });
    document.getElementById('btn-print-invoice').addEventListener('click', () => {
      window.print();
    });
    document.getElementById('btn-go-crm-from-modal').addEventListener('click', () => {
      document.getElementById('invoice-modal').classList.add('hidden');
      navigateTo('sales');
      switchSalesSubtab('crm');
    });
  }

  // Caso o Three.js termine de baixar em conexões lentas após o fallback inicial, promove os palcos para WebGL PBR
  window.VELOCE_UPGRADE_TO_WEBGL = function () {
    if (heroViewer) {
      heroViewer.destroy();
      heroViewer = null;
      initHeroSection();
    }
    if (showroomViewer) {
      showroomViewer.destroy();
      showroomViewer = null;
      if (state.activeView === 'showroom') {
        ensureShowroomViewer();
      }
    }
    if (compareViewer) {
      compareViewer.destroy();
      compareViewer = null;
      if (state.activeView === 'compare') {
        ensureCompareViewer();
        renderComparisonView();
      }
    }
  };

  // Inicialização instantânea ao carregar o DOM
  document.addEventListener('DOMContentLoaded', () => {
    loadPersistedState();
    bindEvents();
    renderHeroState();
    renderCatalog();

    if (typeof window.VELOCE_LOAD_THREE === 'function') {
      window.VELOCE_LOAD_THREE(() => {
        initHeroSection();
        if (state.activeView === 'showroom') {
          if (showroomViewer) {
            showroomViewer.destroy();
            showroomViewer = null;
          }
          ensureShowroomViewer();
        } else if (state.activeView === 'compare') {
          if (compareViewer) {
            compareViewer.destroy();
            compareViewer = null;
          }
          ensureCompareViewer();
          renderComparisonView();
        }
      });
    } else {
      initHeroSection();
    }
  });
})();
