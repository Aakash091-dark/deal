/**
 * Neon PostgreSQL – Create all tables for Deal Tracker
 *
 * Run once:  node setup-neon.js
 */

const { Pool } = require('pg');

const connectionString =
  'postgresql://neondb_owner:npg_Ou2F8PLYcUkK@ep-sparkling-morning-befaduqp-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require';

const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

async function createTables() {
  const client = await pool.connect();

  try {
    console.log('✅ Connected to Neon PostgreSQL');

    await client.query('BEGIN');

    // ── Suppliers ────────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS suppliers (
        supplier_id   SERIAL PRIMARY KEY,
        name          TEXT NOT NULL,
        contact_no    TEXT,
        address       TEXT,
        gst_no        TEXT,
        created_at    TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    console.log('  ✔ suppliers table ready');

    // ── Buyers ──────────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS buyers (
        buyer_id      SERIAL PRIMARY KEY,
        name          TEXT NOT NULL,
        contact_no    TEXT,
        address       TEXT,
        gst_no        TEXT,
        created_at    TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    console.log('  ✔ buyers table ready');

    // ── Deals ───────────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS deals (
        deal_id             SERIAL PRIMARY KEY,
        supplier_id         INTEGER REFERENCES suppliers(supplier_id),
        buyer_id            INTEGER REFERENCES buyers(buyer_id),
        confirmation_date   DATE,
        product_name        TEXT,
        rate                NUMERIC(10,2),
        quantity            INTEGER,
        unit                TEXT DEFAULT 'bags',
        kg_per_unit         INTEGER DEFAULT 50,
        calculation_mode    TEXT DEFAULT 'per_kg',
        discount_percent    NUMERIC(5,2)  DEFAULT 0,
        brokerage_percent   NUMERIC(5,2)  DEFAULT 0.5,
        brokerage_mode      TEXT DEFAULT 'percentage',
        brokerage_per_bag   NUMERIC(10,2) DEFAULT 0,
        gst_percent         NUMERIC(5,2)  DEFAULT 5,
        payment_status      TEXT DEFAULT 'Pending',
        status              TEXT DEFAULT 'Confirmed',
        amount_without_gst  NUMERIC(12,2),
        discount_amount     NUMERIC(12,2),
        gst_amount          NUMERIC(12,2),
        total_amount        NUMERIC(12,2),
        brokerage_amount    NUMERIC(12,2),
        created_at          TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    console.log('  ✔ deals table ready');

    // ── Deliveries ──────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS deliveries (
        delivery_id         SERIAL PRIMARY KEY,
        deal_id             INTEGER REFERENCES deals(deal_id) ON DELETE CASCADE,
        delivery_date       DATE,
        bill_no             TEXT,
        bags_delivered       INTEGER,
        gst_percent         NUMERIC(5,2),
        buyer_name          TEXT,
        amount_without_gst  NUMERIC(12,2),
        gst_amount          NUMERIC(12,2),
        total_amount        NUMERIC(12,2),
        brokerage_amount    NUMERIC(12,2),
        payment_status      TEXT DEFAULT 'Pending',
        created_at          TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    console.log('  ✔ deliveries table ready');

    // ── Bills (from db/database.js legacy schema) ───────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS bills (
        bill_id             SERIAL PRIMARY KEY,
        deal_id             INTEGER REFERENCES deals(deal_id) ON DELETE CASCADE,
        bill_no             TEXT,
        bill_date           DATE,
        amount_without_gst  NUMERIC(12,2),
        gst_amount          NUMERIC(12,2),
        amount_with_gst     NUMERIC(12,2),
        total_quantity       INTEGER,
        created_at          TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    console.log('  ✔ bills table ready');

    // ── Payments ────────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS payments (
        payment_id          SERIAL PRIMARY KEY,
        deal_id             INTEGER REFERENCES deals(deal_id) ON DELETE CASCADE,
        payment_date        DATE,
        amount_paid         NUMERIC(12,2),
        pending_balance     NUMERIC(12,2),
        created_at          TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    console.log('  ✔ payments table ready');

    // ── Brokerage ───────────────────────────────────────────────────────────
    await client.query(`
      CREATE TABLE IF NOT EXISTS brokerage (
        brokerage_id          SERIAL PRIMARY KEY,
        deal_id               INTEGER REFERENCES deals(deal_id) ON DELETE CASCADE,
        brokerage_amount      NUMERIC(10,2),
        brokerage_invoice_no  TEXT,
        brokerage_status      TEXT DEFAULT 'Unpaid',
        created_at            TIMESTAMPTZ DEFAULT NOW()
      )
    `);
    console.log('  ✔ brokerage table ready');

    // ── Indexes for common queries ──────────────────────────────────────────
    await client.query(`CREATE INDEX IF NOT EXISTS idx_deals_supplier    ON deals(supplier_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_deals_buyer       ON deals(buyer_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_deals_conf_date   ON deals(confirmation_date)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_deals_payment     ON deals(payment_status)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_deliveries_deal   ON deliveries(deal_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_deliveries_date   ON deliveries(delivery_date)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_bills_deal        ON bills(deal_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_payments_deal     ON payments(deal_id)`);
    await client.query(`CREATE INDEX IF NOT EXISTS idx_brokerage_deal    ON brokerage(deal_id)`);
    console.log('  ✔ indexes created');

    await client.query('COMMIT');
    console.log('\n🎉 All tables created successfully in Neon PostgreSQL!');

    // ── Verify by listing tables ─────────────────────────────────────────────
    const { rows } = await client.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);
    console.log('\n📋 Tables in database:');
    rows.forEach(r => console.log(`   • ${r.table_name}`));

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Error creating tables:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

createTables();
