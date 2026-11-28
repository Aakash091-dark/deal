#!/usr/bin/env node
/**
 * ═══════════════════════════════════════════════════════════════════════
 *  Deal Tracker — One-Click Build Script
 *  Creates installable desktop apps for Windows & Linux with proper icons.
 *
 *  Usage:
 *    node build-all.js              → Build for current platform
 *    node build-all.js --win        → Build Windows installer (.exe)
 *    node build-all.js --linux      → Build Linux installer (AppImage + deb)
 *    node build-all.js --all        → Build for all platforms
 *    node build-all.js --test       → Run database tests only
 * ═══════════════════════════════════════════════════════════════════════
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const BUILD = path.join(ROOT, 'build');
const PUBLIC = path.join(ROOT, 'public');

// ── Helpers ──────────────────────────────────────────────────────────────
const log = (msg) => console.log(`\n\x1b[36m▶ ${msg}\x1b[0m`);
const ok  = (msg) => console.log(`  \x1b[32m✅ ${msg}\x1b[0m`);
const err = (msg) => console.log(`  \x1b[31m❌ ${msg}\x1b[0m`);
const run = (cmd, opts = {}) => {
  console.log(`  \x1b[90m$ ${cmd}\x1b[0m`);
  try {
    execSync(cmd, { cwd: ROOT, stdio: 'inherit', ...opts });
    return true;
  } catch (e) {
    if (!opts.allowFail) throw e;
    return false;
  }
};

// ── Parse args ───────────────────────────────────────────────────────────
const args = process.argv.slice(2);
const buildWin   = args.includes('--win') || args.includes('--all');
const buildLinux = args.includes('--linux') || args.includes('--all');
const testOnly   = args.includes('--test');
const noPlatformSpecified = !buildWin && !buildLinux && !testOnly;

// If no platform flag, detect current OS
const currentPlatform = process.platform; // 'win32', 'linux', 'darwin'

// ═══════════════════════════════════════════════════════════════════════
//  STEP 1: Install dependencies
// ═══════════════════════════════════════════════════════════════════════
function installDeps() {
  log('Step 1/7 — Installing dependencies');
  
  // Check if node_modules exists and has key packages
  const libPkgs = ['react', 'pg', 'electron', 'sharp'];
  const binPkgs = ['cross-env', 'electron-builder'];  // CLI tools, check bin/ not require()
  
  const missingLibs = libPkgs.filter(p => {
    try { require.resolve(p); return false; } catch { return true; }
  });
  const missingBins = binPkgs.filter(p =>
    !fs.existsSync(path.join(ROOT, 'node_modules', '.bin', p))
  );
  
  const missing = [...missingLibs, ...missingBins];
  if (missing.length > 0) {
    console.log(`  Missing: ${missing.join(', ')}`);
    run('npm install');
    run('npm install --save-dev sharp png-to-ico cross-env electron-builder', { allowFail: true });
  }
  ok('All dependencies installed');
}

// ═══════════════════════════════════════════════════════════════════════
//  STEP 2: Generate app icons (ICO, PNG 256, PNG 512)
// ═══════════════════════════════════════════════════════════════════════
function generateIcons() {
  log('Step 2/7 — Generating app icons');
  
  const icoPath = path.join(PUBLIC, 'icon.ico');
  const pngPath = path.join(PUBLIC, 'icon.png');
  
  // Check if valid icons already exist
  if (fs.existsSync(icoPath) && fs.statSync(icoPath).size > 1000 &&
      fs.existsSync(pngPath) && fs.statSync(pngPath).size > 1000) {
    ok('Valid icons already exist — skipping generation');
    return;
  }
  
  // Create a 256x256 icon programmatically using sharp
  // We generate a simple but professional looking icon
  const sharp = require('sharp');
  
  // Create a gradient background with initials "DT"
  const svgIcon = `
  <svg width="512" height="512" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:#1e3a8a"/>
        <stop offset="100%" style="stop-color:#7c3aed"/>
      </linearGradient>
      <linearGradient id="arrow" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" style="stop-color:#60a5fa"/>
        <stop offset="100%" style="stop-color:#a78bfa"/>
      </linearGradient>
    </defs>
    <rect width="512" height="512" rx="90" fill="url(#bg)"/>
    <!-- Upward arrow / chart line -->
    <path d="M120 380 L220 260 L310 310 L400 140" stroke="url(#arrow)" stroke-width="28" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <polygon points="380,110 420,160 390,155" fill="#a78bfa"/>
    <!-- DT Text -->
    <text x="256" y="440" text-anchor="middle" font-family="Arial,sans-serif" font-weight="bold" font-size="100" fill="white" opacity="0.9">DEAL</text>
  </svg>`;
  
  const svgBuf = Buffer.from(svgIcon);
  
  return sharp(svgBuf)
    .resize(512, 512)
    .png()
    .toBuffer()
    .then(async (png512Buf) => {
      // 512px PNG for Linux
      fs.mkdirSync(BUILD, { recursive: true });
      fs.writeFileSync(path.join(BUILD, 'icon512.png'), png512Buf);
      
      // 256px PNG
      const png256Buf = await sharp(png512Buf).resize(256, 256).png().toBuffer();
      fs.writeFileSync(path.join(PUBLIC, 'icon.png'), png256Buf);
      fs.writeFileSync(path.join(BUILD, 'icon.png'), png256Buf);
      
      // Multi-size ICO (16, 32, 48, 256)
      const sizes = [16, 32, 48, 256];
      const pngs = await Promise.all(
        sizes.map(s => sharp(png512Buf).resize(s, s).png().toBuffer())
      );
      
      // Build ICO binary manually
      const header = Buffer.alloc(6);
      header.writeUInt16LE(0, 0);        // Reserved
      header.writeUInt16LE(1, 2);        // Type: ICO
      header.writeUInt16LE(pngs.length, 4);  // Count
      
      const entries = [];
      let dataOffset = 6 + 16 * pngs.length;
      
      for (let i = 0; i < pngs.length; i++) {
        const entry = Buffer.alloc(16);
        entry.writeUInt8(sizes[i] === 256 ? 0 : sizes[i], 0);
        entry.writeUInt8(sizes[i] === 256 ? 0 : sizes[i], 1);
        entry.writeUInt8(0, 2);
        entry.writeUInt8(0, 3);
        entry.writeUInt16LE(1, 4);
        entry.writeUInt16LE(32, 6);
        entry.writeUInt32LE(pngs[i].length, 8);
        entry.writeUInt32LE(dataOffset, 12);
        entries.push(entry);
        dataOffset += pngs[i].length;
      }
      
      const ico = Buffer.concat([header, ...entries, ...pngs]);
      fs.writeFileSync(path.join(PUBLIC, 'icon.ico'), ico);
      fs.writeFileSync(path.join(BUILD, 'icon.ico'), ico);
      
      ok(`Icons created — ICO: ${(ico.length/1024).toFixed(0)}KB, PNG: ${(png256Buf.length/1024).toFixed(0)}KB`);
    });
}

// ═══════════════════════════════════════════════════════════════════════
//  STEP 3: Verify Neon PostgreSQL connection & types
// ═══════════════════════════════════════════════════════════════════════
function testDatabase() {
  log('Step 3/7 — Testing Neon PostgreSQL database');
  
  const Database = require('./src/database/neondb');
  const db = new Database();
  let passed = 0, failed = 0;
  
  const assert = (cond, label) => {
    if (cond) { passed++; } else { failed++; err(label); }
  };
  
  return db.ready.then(async () => {
    // Add test data
    const sup = await db.addSupplier({ name: '__Test Supplier__', contact_no: '0000', address: 'Test', gst_no: 'T1' });
    assert(typeof sup.lastID === 'number', 'addSupplier lastID type');
    
    const buy = await db.addBuyer({ name: '__Test Buyer__', contact_no: '0000', address: 'Test', gst_no: 'T2' });
    assert(typeof buy.lastID === 'number', 'addBuyer lastID type');
    
    const deal = await db.addDeal({
      supplier_id: sup.lastID, buyer_id: buy.lastID,
      confirmation_date: '2025-01-15', product_name: 'Test Product',
      rate: 100.5, quantity: 50, unit: 'bags', kg_per_unit: 50,
      calculation_mode: 'per_kg', discount_percent: 2, brokerage_percent: 0.5,
      brokerage_mode: 'percentage', brokerage_per_bag: 0, gst_percent: 5,
      amount_without_gst: 251250, discount_amount: 5025,
      gst_amount: 12311.25, total_amount: 258536.25, brokerage_amount: 1231.13,
    });
    assert(typeof deal.lastID === 'number', 'addDeal lastID type');
    
    // Verify critical types
    const deals = await db.getDeals();
    const d = deals.find(x => x.deal_id === deal.lastID);
    assert(typeof d.rate === 'number', 'rate must be number');
    assert(typeof d.quantity === 'number', 'quantity must be number');
    assert(typeof d.kg_per_unit === 'number', 'kg_per_unit must be number');
    assert(typeof d.discount_percent === 'number', 'discount_percent must be number');
    assert(typeof d.brokerage_percent === 'number', 'brokerage_percent must be number');
    assert(typeof d.gst_percent === 'number', 'gst_percent must be number');
    assert(typeof d.brokerage_amount === 'number', 'brokerage_amount must be number');
    assert(typeof d.total_amount === 'number', 'total_amount must be number');
    assert(typeof d.confirmation_date === 'string', 'confirmation_date must be string');
    assert(d.confirmation_date === '2025-01-15', 'confirmation_date format YYYY-MM-DD');
    assert(typeof d.supplier_name === 'string', 'supplier_name must be string');
    assert(typeof d.buyer_name === 'string', 'buyer_name must be string');
    
    // Arithmetic check
    const calc = d.rate * d.quantity * d.kg_per_unit;
    assert(typeof calc === 'number' && !isNaN(calc), 'arithmetic works');
    assert(typeof calc.toFixed === 'function', 'toFixed works');
    assert(typeof calc.toLocaleString === 'function', 'toLocaleString works');
    
    // Delivery
    await db.addDelivery({
      deal_id: deal.lastID, delivery_date: '2025-01-20',
      bill_no: 'T-001', bags_delivered: 10, gst_percent: 5,
      buyer_name: '__Test Buyer__',
      amount_without_gst: 49245, gst_amount: 2462.25,
      total_amount: 51707.25, brokerage_amount: 246.23,
      payment_status: 'Pending'
    });
    
    const summary = await db.getDeliverySummary(deal.lastID);
    assert(typeof summary.total_bags === 'number', 'summary total_bags is number');
    assert(typeof summary.total_amount === 'number', 'summary total_amount is number');
    
    const stats = await db.getDashboardStats();
    assert(typeof stats.totalDeals === 'number', 'dashboard totalDeals is number');
    assert(typeof stats.totalBrokerage === 'number', 'dashboard totalBrokerage is number');
    
    // Update & payment
    await db.updateDealPayment(deal.lastID, 'Delivered');
    await db.markDealPaid(deal.lastID);
    const report = await db.reportDeliveriesDetailed({ buyer_name: '__Test Buyer__' });
    assert(report.length === 1, 'reportDeliveriesDetailed filters');
    
    // Delete test data
    await db.deleteDeal(deal.lastID);
    // Clean orphan test supplier/buyer via raw query
    await db._query("DELETE FROM suppliers WHERE name = '__Test Supplier__'");
    await db._query("DELETE FROM buyers WHERE name = '__Test Buyer__'");
    
    db.close();
    
    if (failed === 0) {
      ok(`Database: ${passed} tests passed — all types correct`);
    } else {
      err(`Database: ${passed} passed, ${failed} FAILED`);
      process.exit(1);
    }
  });
}

// ═══════════════════════════════════════════════════════════════════════
//  STEP 4: Ensure index.html has favicon + meta tags
// ═══════════════════════════════════════════════════════════════════════
function patchHtml() {
  log('Step 4/7 — Patching index.html with favicon & meta tags');
  
  const htmlPath = path.join(PUBLIC, 'index.html');
  let html = fs.readFileSync(htmlPath, 'utf8');
  
  if (html.includes('icon.png')) {
    ok('index.html already has favicon');
    return;
  }
  
  html = html.replace(
    '<meta charset="utf-8" />',
    `<meta charset="utf-8" />
    <link rel="icon" href="%PUBLIC_URL%/icon.png" />
    <link rel="apple-touch-icon" href="%PUBLIC_URL%/icon.png" />
    <meta name="description" content="Deal Tracker - Broker Deal Management System" />`
  );
  
  fs.writeFileSync(htmlPath, html);
  ok('Favicon and meta tags added');
}

// ═══════════════════════════════════════════════════════════════════════
//  STEP 5: Ensure electron.js has window icon
// ═══════════════════════════════════════════════════════════════════════
function patchElectron() {
  log('Step 5/7 — Patching electron.js with window icon');
  
  const electronPath = path.join(PUBLIC, 'electron.js');
  let code = fs.readFileSync(electronPath, 'utf8');
  
  if (code.includes("icon: path.join")) {
    ok('electron.js already has window icon');
    return;
  }
  
  code = code.replace(
    "title: 'Deal Tracker - Broker Management System',",
    "icon: path.join(__dirname, 'icon.png'),\n    title: 'Deal Tracker - Broker Management System',"
  );
  
  fs.writeFileSync(electronPath, code);
  ok('Window icon configured');
}

// ═══════════════════════════════════════════════════════════════════════
//  STEP 6: Build React production bundle
// ═══════════════════════════════════════════════════════════════════════
function buildReact() {
  log('Step 6/7 — Building React production bundle');
  run('npx react-scripts build');
  
  // Copy icons into build/ (react-scripts copies public/ → build/)
  // but icon512 needs to be generated fresh for linux
  const sharp = require('sharp');
  const pngSrc = path.join(PUBLIC, 'icon.png');
  if (fs.existsSync(pngSrc)) {
    // Ensure icon512 is in build/
    return sharp(pngSrc).resize(512, 512).png().toFile(path.join(BUILD, 'icon512.png'))
      .then(() => {
        // Also ensure ico is in build/
        const icoSrc = path.join(PUBLIC, 'icon.ico');
        if (fs.existsSync(icoSrc)) {
          fs.copyFileSync(icoSrc, path.join(BUILD, 'icon.ico'));
        }
        ok('React build complete + icons copied to build/');
      });
  }
  ok('React build complete');
}

// ═══════════════════════════════════════════════════════════════════════
//  STEP 7: Build Electron installers
// ═══════════════════════════════════════════════════════════════════════
function buildInstallers(platforms) {
  log('Step 7/7 — Building Electron installers');
  
  if (platforms.length === 0) {
    console.log('  No platform specified, skipping installer build.');
    console.log('  Run with --win, --linux, or --all to build installers.');
    return;
  }
  
  for (const platform of platforms) {
    console.log(`\n  \x1b[33m📦 Building for ${platform}...\x1b[0m`);
    const flag = platform === 'win' ? '--win --x64' : '--linux --x64';
    run(`npx electron-builder ${flag}`);
    ok(`${platform} build complete`);
  }
  
  // List output
  console.log('\n  \x1b[33m📁 Build output:\x1b[0m');
  const distDir = path.join(ROOT, 'dist');
  if (fs.existsSync(distDir)) {
    const files = fs.readdirSync(distDir)
      .filter(f => f.endsWith('.exe') || f.endsWith('.AppImage') || f.endsWith('.deb') || f.endsWith('.yml'))
      .map(f => {
        const stat = fs.statSync(path.join(distDir, f));
        const sizeMB = (stat.size / (1024 * 1024)).toFixed(1);
        return `  ${f}  (${sizeMB} MB)`;
      });
    files.forEach(f => console.log(`  \x1b[32m${f}\x1b[0m`));
  }
}

// ═══════════════════════════════════════════════════════════════════════
//  MAIN
// ═══════════════════════════════════════════════════════════════════════
(async () => {
  console.log('\x1b[1m');
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║          DEAL TRACKER — Build Script                  ║');
  console.log('╚════════════════════════════════════════════════════════╝');
  console.log('\x1b[0m');
  
  const startTime = Date.now();
  
  try {
    // Step 1: Dependencies
    installDeps();
    
    // Step 2: Icons
    await generateIcons();
    
    // Step 3: Database test
    await testDatabase();
    
    // If test-only mode, stop here
    if (testOnly) {
      console.log('\n\x1b[32m✅ All tests passed. Exiting (--test mode).\x1b[0m\n');
      process.exit(0);
    }
    
    // Step 4: Patch HTML
    patchHtml();
    
    // Step 5: Patch Electron
    patchElectron();
    
    // Step 6: React build
    await buildReact();
    
    // Step 7: Electron installers
    const platforms = [];
    if (buildWin) platforms.push('win');
    if (buildLinux) platforms.push('linux');
    if (noPlatformSpecified) {
      // Auto-detect current platform
      if (currentPlatform === 'win32') platforms.push('win');
      else if (currentPlatform === 'linux') platforms.push('linux');
      else if (currentPlatform === 'darwin') platforms.push('mac');
    }
    buildInstallers(platforms);
    
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
    
    console.log('\n\x1b[1m\x1b[32m');
    console.log('╔════════════════════════════════════════════════════════╗');
    console.log(`║  ✅ BUILD COMPLETE — ${elapsed}s                          ║`);
    console.log('╚════════════════════════════════════════════════════════╝');
    console.log('\x1b[0m');
    
    if (platforms.length > 0) {
      console.log('  Installers are in the \x1b[1mdist/\x1b[0m folder:');
      if (platforms.includes('win')) {
        console.log('    🪟  Windows: dist/Deal Tracker Setup 1.0.0.exe');
        console.log('       → Double-click to install, creates desktop icon + start menu');
      }
      if (platforms.includes('linux')) {
        console.log('    🐧  Linux:   dist/Deal Tracker-1.0.0.AppImage');
        console.log('       → chmod +x and run, or install the .deb package');
      }
    } else {
      console.log('  To build installers, run:');
      console.log('    node build-all.js --win      (Windows .exe installer)');
      console.log('    node build-all.js --linux    (Linux AppImage + .deb)');
      console.log('    node build-all.js --all      (Both platforms)');
    }
    console.log('');
    
  } catch (error) {
    console.error('\n\x1b[31m❌ BUILD FAILED:\x1b[0m', error.message);
    console.error(error.stack);
    process.exit(1);
  }
})();
