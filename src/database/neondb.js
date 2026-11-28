/**
 * Neon PostgreSQL Database Module for Deal Tracker
 *
 * Drop-in replacement for the SQLite / MongoDB database class.
 * Uses the exact same method signatures so the Electron IPC layer
 * (public/electron.js) doesn't need any changes.
 */

const { Pool, types } = require('pg');

// ── Type parsers ──────────────────────────────────────────────────────────────
// PostgreSQL NUMERIC (OID 1700) comes back as a string; convert to Number
// so front-end arithmetic (rate * quantity, etc.) works correctly.
types.setTypeParser(1700, (val) => parseFloat(val));
// BIGINT (OID 20) – SUM() on INTEGER columns returns bigint as a string.
types.setTypeParser(20, (val) => parseInt(val, 10));
// DATE (OID 1082) comes back as a JS Date object; convert to 'YYYY-MM-DD' string
// so the UI date filters and formatDate() work correctly.
types.setTypeParser(1082, (val) => val);  // already 'YYYY-MM-DD' string from wire

const connectionString =
  process.env.NEON_DATABASE_URL ||
  'postgresql://neondb_owner:npg_Ou2F8PLYcUkK@ep-sparkling-morning-befaduqp-pooler.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require';

const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

class Database {
  constructor() {
    // Eagerly verify the connection and ensure tables exist
    this.ready = this._init();
  }

  async _init() {
    try {
      const res = await pool.query('SELECT NOW()');
      console.log('Neon PostgreSQL connected at', res.rows[0].now);
    } catch (err) {
      console.error('Neon PostgreSQL connection failed:', err.message);
      throw err;
    }
  }

  /* ── helpers ─────────────────────────────────────────────────────────── */
  async _query(text, params = []) {
    await this.ready;              // make sure the pool is verified
    const { rows } = await pool.query(text, params);
    return rows;
  }

  async _queryOne(text, params = []) {
    const rows = await this._query(text, params);
    return rows[0] || null;
  }

  /* ── Suppliers ───────────────────────────────────────────────────────── */
  async addSupplier(supplier) {
    const { name, contact_no, address, gst_no } = supplier;
    const row = await this._queryOne(
      `INSERT INTO suppliers (name, contact_no, address, gst_no)
       VALUES ($1, $2, $3, $4) RETURNING supplier_id`,
      [name, contact_no, address, gst_no]
    );
    return { lastID: row.supplier_id };
  }

  async getSuppliers() {
    return this._query('SELECT * FROM suppliers ORDER BY name');
  }

  /* ── Buyers ──────────────────────────────────────────────────────────── */
  async addBuyer(buyer) {
    const { name, contact_no, address, gst_no } = buyer;
    const row = await this._queryOne(
      `INSERT INTO buyers (name, contact_no, address, gst_no)
       VALUES ($1, $2, $3, $4) RETURNING buyer_id`,
      [name, contact_no, address, gst_no]
    );
    return { lastID: row.buyer_id };
  }

  async getBuyers() {
    return this._query('SELECT * FROM buyers ORDER BY name');
  }

  /* ── Deals ───────────────────────────────────────────────────────────── */
  async addDeal(deal) {
    const {
      supplier_id, buyer_id, confirmation_date, product_name, rate, quantity,
      unit, kg_per_unit, calculation_mode, discount_percent, brokerage_percent,
      brokerage_mode, brokerage_per_bag, gst_percent,
      amount_without_gst, discount_amount, gst_amount, total_amount, brokerage_amount,
    } = deal;

    const row = await this._queryOne(
      `INSERT INTO deals (
         supplier_id, buyer_id, confirmation_date, product_name, rate, quantity,
         unit, kg_per_unit, calculation_mode, discount_percent, brokerage_percent,
         brokerage_mode, brokerage_per_bag, gst_percent,
         amount_without_gst, discount_amount, gst_amount, total_amount, brokerage_amount
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
       RETURNING deal_id`,
      [
        Number(supplier_id), Number(buyer_id), confirmation_date, product_name,
        Number(rate), Number(quantity), unit || 'bags',
        Number(kg_per_unit || 50), calculation_mode || 'per_kg',
        Number(discount_percent || 0), Number(brokerage_percent || 0.5),
        brokerage_mode || 'percentage', Number(brokerage_per_bag || 0),
        Number(gst_percent || 5),
        amount_without_gst, discount_amount, gst_amount, total_amount, brokerage_amount,
      ]
    );
    return { lastID: row.deal_id };
  }

  async getDeals() {
    return this._query(`
      SELECT d.*,
             s.name AS supplier_name,
             b.name AS buyer_name
      FROM   deals d
      LEFT JOIN suppliers s ON d.supplier_id = s.supplier_id
      LEFT JOIN buyers    b ON d.buyer_id    = b.buyer_id
      ORDER BY d.confirmation_date DESC
    `);
  }

  async updateDeal(deal) {
    const {
      deal_id, supplier_id, buyer_id, confirmation_date, product_name,
      rate, quantity, unit, kg_per_unit, calculation_mode, discount_percent,
      brokerage_percent, brokerage_mode, brokerage_per_bag, gst_percent,
      amount_without_gst, discount_amount, gst_amount, total_amount, brokerage_amount,
    } = deal;

    await this._query(
      `UPDATE deals SET
         supplier_id=$1, buyer_id=$2, confirmation_date=$3, product_name=$4,
         rate=$5, quantity=$6, unit=$7, kg_per_unit=$8, calculation_mode=$9,
         discount_percent=$10, brokerage_percent=$11, brokerage_mode=$12,
         brokerage_per_bag=$13, gst_percent=$14,
         amount_without_gst=$15, discount_amount=$16, gst_amount=$17,
         total_amount=$18, brokerage_amount=$19
       WHERE deal_id=$20`,
      [
        Number(supplier_id), Number(buyer_id), confirmation_date, product_name,
        Number(rate), Number(quantity), unit || 'bags',
        Number(kg_per_unit || 50), calculation_mode || 'per_kg',
        Number(discount_percent || 0), Number(brokerage_percent || 0.5),
        brokerage_mode || 'percentage', Number(brokerage_per_bag || 0),
        Number(gst_percent || 5),
        amount_without_gst, discount_amount, gst_amount, total_amount, brokerage_amount,
        Number(deal_id),
      ]
    );
    return { success: true };
  }

  async deleteDeal(dealId) {
    // deliveries cascade-deleted via FK
    await this._query('DELETE FROM deals WHERE deal_id = $1', [dealId]);
    return { success: true };
  }

  async updateDealPayment(dealId, paymentStatus) {
    await this._query(
      'UPDATE deals SET payment_status = $1 WHERE deal_id = $2',
      [paymentStatus, dealId]
    );
    return { success: true };
  }

  /* ── Deliveries ──────────────────────────────────────────────────────── */
  async addDelivery(delivery) {
    const {
      deal_id, delivery_date, bill_no, bags_delivered, gst_percent,
      buyer_name, amount_without_gst, gst_amount, total_amount,
      brokerage_amount, payment_status,
    } = delivery;

    const row = await this._queryOne(
      `INSERT INTO deliveries (
         deal_id, delivery_date, bill_no, bags_delivered, gst_percent,
         buyer_name, amount_without_gst, gst_amount, total_amount,
         brokerage_amount, payment_status
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING delivery_id`,
      [
        deal_id, delivery_date, bill_no, bags_delivered, gst_percent,
        buyer_name, amount_without_gst, gst_amount, total_amount,
        brokerage_amount, payment_status || 'Pending',
      ]
    );
    return { lastID: row.delivery_id };
  }

  async getDeliveries(params = {}) {
    let query = 'SELECT * FROM deliveries';
    const values = [];

    if (params.deal_id) {
      values.push(params.deal_id);
      query += ` WHERE deal_id = $${values.length}`;
    }
    query += ' ORDER BY delivery_date DESC';

    return this._query(query, values);
  }

  async getDeliverySummary(dealId) {
    const row = await this._queryOne(
      `SELECT
         COALESCE(SUM(bags_delivered), 0)  AS total_bags,
         COALESCE(SUM(total_amount), 0)    AS total_amount,
         COALESCE(SUM(brokerage_amount), 0) AS total_brokerage
       FROM deliveries
       WHERE deal_id = $1`,
      [dealId]
    );
    return row;
  }

  async markDealPaid(dealId) {
    await this._query('UPDATE deals      SET payment_status = $1 WHERE deal_id = $2', ['Paid', dealId]);
    await this._query('UPDATE deliveries SET payment_status = $1 WHERE deal_id = $2', ['Paid', dealId]);
    return { success: true };
  }

  async reportDeliveriesDetailed(filters = {}) {
    let query = 'SELECT * FROM deliveries WHERE 1=1';
    const values = [];

    if (filters.buyer_name) {
      values.push(filters.buyer_name);
      query += ` AND buyer_name = $${values.length}`;
    }
    if (filters.start_date) {
      values.push(filters.start_date);
      query += ` AND delivery_date >= $${values.length}`;
    }
    if (filters.end_date) {
      values.push(filters.end_date);
      query += ` AND delivery_date <= $${values.length}`;
    }
    query += ' ORDER BY delivery_date ASC';

    return this._query(query, values);
  }

  /* ── Dashboard ───────────────────────────────────────────────────────── */
  async getDashboardStats() {
    const row = await this._queryOne(`
      SELECT
        COUNT(*)::int                                                       AS "totalDeals",
        COALESCE(SUM(brokerage_amount), 0)                                  AS "totalBrokerage",
        COALESCE(SUM(CASE WHEN payment_status != 'Paid'
                          THEN brokerage_amount ELSE 0 END), 0)             AS "pendingBrokerage"
      FROM deals
    `);
    return row;
  }

  /* ── Reset ───────────────────────────────────────────────────────────── */
  async resetAllData() {
    await this._query('TRUNCATE suppliers, buyers, deals, deliveries, bills, payments, brokerage RESTART IDENTITY CASCADE');
    return { success: true };
  }

  /* ── Close ───────────────────────────────────────────────────────────── */
  close() {
    pool.end().then(() => console.log('Neon pool closed'));
  }
}

module.exports = Database;
