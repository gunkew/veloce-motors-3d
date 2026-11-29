# Veloce Motors 3D 🏎️

Concessionária Digital Interativa com **Showroom 3D em Tempo Real (WebGL / Three.js)**, **Arena Comparativa em Escala Real 1:1** e **Módulo Comercial Integrado (PDV, Financiamento, Troca & CRM/ERP)**.

---

## ✨ Principais Funcionalidades

1. **Vitrine & Estoque Inteligente**
   - Palco 3D interativo no banner principal com telemetria dinâmica.
   - Busca instantânea por marca, modelo ou motorização, filtros por categoria/faixa de preço e ordenação por potência, 0–100 km/h ou valor.

2. **Showroom 3D Interativo 360° (WebGL PBR)**
   - Modelos 3D paramétricos em escala real (`1 unidade = 1 metro`) com pintura automotiva *Clearcoat* metálica.
   - Personalização em tempo real de pintura e acabamento de rodas.
   - Controles interativos: abertura/fechamento de portas, faróis e lanternas em LED, Modo Pista (giro das rodas), rotação 360°, 6 ângulos de câmera e *hotspots* técnicos.
   - Três ambientes de iluminação de estúdio (*Estúdio Dark*, *Showroom Clean* e *Cyber Neon*).

3. **Comparador de Veículos em Escala Real 1:1**
   - Até 3 veículos lado a lado no mesmo palco 3D com piso graduado em metros.
   - Comparativo técnico completo com destaque automático de vencedores por categoria e diagnóstico de perfil de compra.

4. **Módulo de Vendas (PDV + CRM & Controle de Estoque)**
   - **PDV / Simulador**: configuração sincronizada com o Showroom 3D, pacotes opcionais, avaliação de seminovo na troca (Tabela FIPE) e engenharia financeira (PIX com desconto automático, Financiamento CDC Tabela Price ou Consórcio).
   - **Emissão de Contrato / Proposta A4**: geração imediata pronta para impressão ou salvamento em PDF.
   - **CRM & ERP**: KPIs executivos, meta mensal, histórico de pedidos e baixa automática de estoque persistida em `localStorage`.

---

## 🚀 Como Executar Localmente

### Opção 1: Servidor Local Nativo (Windows)
Dê duplo clique no arquivo **`iniciar.bat`** ou execute no PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File .\server.ps1 -Port 8080 -OpenBrowser
```

A aplicação ficará disponível em `http://localhost:8080/`.

### Opção 2: Abertura Direta
Como a dependência `Three.js (r128)` já está incluída localmente em `js/vendor/three.min.js`, você também pode abrir diretamente o arquivo `index.html` (ou a versão unificada `veloce-motors-3d-completo.html`) em qualquer navegador moderno.

---

## 📁 Estrutura do Projeto

```text
veloce-motors-3d/
├── css/
│   └── styles.css                   # Design system, layout responsivo e folha de impressão A4
├── js/
│   ├── vendor/
│   │   └── three.min.js             # Motor 3D WebGL Three.js (r128) local
│   ├── data.js                      # Base de dados de veículos, cores, rodas, opcionais e vendas
│   ├── carBuilder3d.js              # Construtor paramétrico 3D automotivo em escala 1:1
│   ├── viewer3d.js                  # Gerenciador de cenas WebGL PBR e fallback Canvas 3D
│   └── app.js                       # Controlador SPA, Comparador, PDV e CRM
├── index.html                       # Aplicação principal modular
├── veloce-motors-3d-completo.html   # Versão single-file autocontida
├── server.ps1                       # Servidor HTTP local nativo (.NET HttpListener)
├── iniciar.bat                      # Inicializador rápido para Windows
└── package.json                     # Manifesto e metadados do projeto
```
