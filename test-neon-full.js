/**
 * Comprehensive end-to-end test for Neon PostgreSQL database module.
 * Tests EVERY API method used by EVERY component in the Deal Tracker app.
 */

const Database = require('./src/database/neondb');

const PASS = '✅';
const FAIL = '❌';
let passed = 0, failed = 0;

function assert(condition, label, detail = '') {
  if (condition) {
    console.log(`  ${PASS} ${label}`);
    passed++;
  } else {
    console.log(`  ${FAIL} ${label} ${detail}`);
    failed++;
  }
}

(async () => {
  const db = new Database();

  try {
    // ══════════════════════════════════════════════════════════════════════
    console.log('\n═══ 1. SUPPLIERS (Suppliers.js, DealEntry.js) ═══');
    // ══════════════════════════════════════════════════════════════════════
    const sup1 = await db.addSupplier({ name: 'ABC Mills', contact_no: '9876543210', address: 'Ahmedabad', gst_no: '24AAA1234F1Z5' });
    assert(typeof sup1.lastID === 'number', 'addSupplier returns numeric lastID', `got: ${typeof sup1.lastID}`);

    const sup2 = await db.addSupplier({ name: 'DEF Textiles', contact_no: '8765432109', address: 'Surat', gst_no: '24BBB5678G1Z3' });

    const suppliers = await db.getSuppliers();
    assert(Array.isArray(suppliers), 'getSuppliers returns array');
    assert(suppliers.length === 2, 'getSuppliers has 2 rows');
    assert(suppliers[0].name === 'ABC Mills', 'getSuppliers sorted alphabetically');
    assert(typeof suppliers[0].supplier_id === 'number', 'supplier_id is number');
    assert(typeof suppliers[0].created_at !== 'undefined', 'created_at present');

    // ══════════════════════════════════════════════════════════════════════
    console.log('\n═══ 2. BUYERS (Buyers.js, DealEntry.js) ═══');
    // ══════════════════════════════════════════════════════════════════════
    const buy1 = await db.addBuyer({ name: 'XYZ Traders', contact_no: '7654321098', address: 'Mumbai', gst_no: '27CCC9012H1Z1' });
    assert(typeof buy1.lastID === 'number', 'addBuyer returns numeric lastID');

    const buy2 = await db.addBuyer({ name: 'PQR Enterprise', contact_no: '6543210987', address: 'Delhi', gst_no: '07DDD3456J1Z9' });

    const buyers = await db.getBuyers();
    assert(Array.isArray(buyers), 'getBuyers returns array');
    assert(buyers.length === 2, 'getBuyers has 2 rows');
    assert(typeof buyers[0].buyer_id === 'number', 'buyer_id is number');

    // ══════════════════════════════════════════════════════════════════════
    console.log('\n═══ 3. DEALS - ADD (DealEntry.js) ═══');
    // ══════════════════════════════════════════════════════════════════════
    const deal1 = await db.addDeal({
      supplier_id: sup1.lastID, buyer_id: buy1.lastID,
      confirmation_date: '2025-03-15', product_name: 'Cotton Yarn 40s',
      rate: 189, quantity: 350, unit: 'bags',
      kg_per_unit: 50, calculation_mode: 'per_kg',
      discount_percent: 1.5, brokerage_percent: 0.5,
      brokerage_mode: 'percentage', brokerage_per_bag: 0,
      gst_percent: 5,
      amount_without_gst: 3307500, discount_amount: 49612.50,
      gst_amount: 162894.38, total_amount: 3420781.88, brokerage_amount: 16289.44,
    });
    assert(typeof deal1.lastID === 'number', 'addDeal returns numeric lastID');

    const deal2 = await db.addDeal({
      supplier_id: sup2.lastID, buyer_id: buy2.lastID,
      confirmation_date: '2025-04-10', product_name: 'Polyester',
      rate: 85, quantity: 200, unit: 'bags',
      kg_per_unit: 50, calculation_mode: 'per_kg',
      discount_percent: 0, brokerage_percent: 0.5,
      brokerage_mode: 'percentage', brokerage_per_bag: 0,
      gst_percent: 5,
      amount_without_gst: 850000, discount_amount: 0,
      gst_amount: 42500, total_amount: 892500, brokerage_amount: 4250,
    });

    // ══════════════════════════════════════════════════════════════════════
    console.log('\n═══ 4. DEALS - GET (Dashboard.js, Reports.js, ExcelReport.js, BrokerageInvoice.js) ═══');
    // ══════════════════════════════════════════════════════════════════════
    const deals = await db.getDeals();
    assert(deals.length === 2, 'getDeals returns 2 deals');
    const d = deals.find(x => x.deal_id === deal1.lastID);
    // Type checks critical for front-end arithmetic
    assert(typeof d.rate === 'number', 'deal.rate is number', `got: ${typeof d.rate} = ${d.rate}`);
    assert(typeof d.quantity === 'number', 'deal.quantity is number');
    assert(typeof d.kg_per_unit === 'number', 'deal.kg_per_unit is number');
    assert(typeof d.discount_percent === 'number', 'deal.discount_percent is number');
    assert(typeof d.brokerage_percent === 'number', 'deal.brokerage_percent is number');
    assert(typeof d.gst_percent === 'number', 'deal.gst_percent is number');
    assert(typeof d.brokerage_amount === 'number', 'deal.brokerage_amount is number');
    assert(typeof d.total_amount === 'number', 'deal.total_amount is number');
    assert(typeof d.amount_without_gst === 'number', 'deal.amount_without_gst is number');
    assert(typeof d.discount_amount === 'number', 'deal.discount_amount is number');
    assert(typeof d.gst_amount === 'number', 'deal.gst_amount is number');
    assert(typeof d.confirmation_date === 'string', 'confirmation_date is string', `got: ${typeof d.confirmation_date}`);
    assert(d.confirmation_date === '2025-03-15', 'confirmation_date = YYYY-MM-DD', `got: ${d.confirmation_date}`);
    assert(typeof d.supplier_name === 'string', 'supplier_name joined');
    assert(d.supplier_name === 'ABC Mills', 'supplier_name correct');
    assert(typeof d.buyer_name === 'string', 'buyer_name joined');
    assert(d.buyer_name === 'XYZ Traders', 'buyer_name correct');
    assert(d.calculation_mode === 'per_kg', 'calculation_mode correct');
    assert(d.brokerage_mode === 'percentage', 'brokerage_mode correct');
    assert(d.payment_status === 'Pending', 'payment_status default Pending');
    assert(d.status === 'Confirmed', 'status default Confirmed');
    assert(typeof d.brokerage_per_bag === 'number', 'brokerage_per_bag is number');

    // Test arithmetic (simulating ExcelReport.js calculateAmount)
    let calcAmount = d.rate * d.quantity * d.kg_per_unit;
    assert(calcAmount === 3307500, 'rate*quantity*kg_per_unit arithmetic works', `got: ${calcAmount}`);
    assert(typeof calcAmount.toFixed === 'function', '.toFixed() works on result');
    assert(typeof calcAmount.toLocaleString === 'function', '.toLocaleString() works on result');

    // Date formatting (simulating ExcelReport.js formatDate)
    const date = new Date(d.confirmation_date);
    assert(!isNaN(date.getTime()), 'new Date(confirmation_date) is valid');

    // ══════════════════════════════════════════════════════════════════════
    console.log('\n═══ 5. DEALS - UPDATE (DealEntry.js edit mode) ═══');
    // ══════════════════════════════════════════════════════════════════════
    const updateResult = await db.updateDeal({
      deal_id: deal1.lastID,
      supplier_id: sup1.lastID, buyer_id: buy1.lastID,
      confirmation_date: '2025-03-16', product_name: 'Cotton Yarn 40s Updated',
      rate: 195, quantity: 350, unit: 'bags',
      kg_per_unit: 50, calculation_mode: 'per_kg',
      discount_percent: 2, brokerage_percent: 0.5,
      brokerage_mode: 'percentage', brokerage_per_bag: 0,
      gst_percent: 5,
      amount_without_gst: 3412500, discount_amount: 68250,
      gst_amount: 167212.50, total_amount: 3511462.50, brokerage_amount: 16721.25,
    });
    assert(updateResult.success === true, 'updateDeal returns success');
    const updatedDeals = await db.getDeals();
    const updated = updatedDeals.find(x => x.deal_id === deal1.lastID);
    assert(updated.product_name === 'Cotton Yarn 40s Updated', 'product_name updated');
    assert(updated.rate === 195, 'rate updated');

    // ══════════════════════════════════════════════════════════════════════
    console.log('\n═══ 6. DEALS - PAYMENT STATUS (Dashboard.js, Reports.js, DealDetails.js) ═══');
    // ══════════════════════════════════════════════════════════════════════
    const payResult = await db.updateDealPayment(deal1.lastID, 'Delivered');
    assert(payResult.success === true, 'updateDealPayment returns success');
    const afterPay = (await db.getDeals()).find(x => x.deal_id === deal1.lastID);
    assert(afterPay.payment_status === 'Delivered', 'payment_status updated to Delivered');

    // ══════════════════════════════════════════════════════════════════════
    console.log('\n═══ 7. DELIVERIES - ADD (GoodsDelivered.js) ═══');
    // ══════════════════════════════════════════════════════════════════════
    const del1 = await db.addDelivery({
      deal_id: deal1.lastID, delivery_date: '2025-03-20',
      bill_no: 'INV-001', bags_delivered: 100, gst_percent: 5,
      buyer_name: 'XYZ Traders',
      amount_without_gst: 955500, gst_amount: 47775,
      total_amount: 1003275, brokerage_amount: 4777.50,
      payment_status: 'Pending'
    });
    assert(typeof del1.lastID === 'number', 'addDelivery returns numeric lastID');

    const del2 = await db.addDelivery({
      deal_id: deal1.lastID, delivery_date: '2025-03-25',
      bill_no: 'INV-002', bags_delivered: 150, gst_percent: 5,
      buyer_name: 'XYZ Traders',
      amount_without_gst: 1433250, gst_amount: 71662.50,
      total_amount: 1504912.50, brokerage_amount: 7166.25,
      payment_status: 'Pending'
    });

    // ══════════════════════════════════════════════════════════════════════
    console.log('\n═══ 8. DELIVERIES - GET (GoodsDelivered.js, DealDetails.js) ═══');
    // ══════════════════════════════════════════════════════════════════════
    const allDeliveries = await db.getDeliveries({});
    assert(allDeliveries.length === 2, 'getDeliveries() returns all');

    const dealDeliveries = await db.getDeliveries({ deal_id: deal1.lastID });
    assert(dealDeliveries.length === 2, 'getDeliveries(deal_id) filters correctly');
    const dv = dealDeliveries[0];
    assert(typeof dv.delivery_id === 'number', 'delivery_id is number');
    assert(typeof dv.deal_id === 'number', 'delivery.deal_id is number');
    assert(typeof dv.bags_delivered === 'number', 'bags_delivered is number');
    assert(typeof dv.amount_without_gst === 'number', 'delivery.amount_without_gst is number');
    assert(typeof dv.gst_amount === 'number', 'delivery.gst_amount is number');
    assert(typeof dv.total_amount === 'number', 'delivery.total_amount is number');
    assert(typeof dv.brokerage_amount === 'number', 'delivery.brokerage_amount is number');
    assert(typeof dv.gst_percent === 'number', 'delivery.gst_percent is number');
    assert(typeof dv.delivery_date === 'string', 'delivery_date is string');
    assert(typeof dv.buyer_name === 'string', 'delivery.buyer_name is string');
    assert(typeof dv.payment_status === 'string', 'delivery.payment_status is string');

    // DealDetails.js does Number(r.amount_without_gst || 0).toLocaleString('en-IN')
    assert(typeof Number(dv.amount_without_gst).toLocaleString === 'function', 'Number(delivery.amount).toLocaleString works');

    // ══════════════════════════════════════════════════════════════════════
    console.log('\n═══ 9. DELIVERY SUMMARY (GoodsDelivered.js, DealDetails.js) ═══');
    // ══════════════════════════════════════════════════════════════════════
    const summary = await db.getDeliverySummary(deal1.lastID);
    assert(summary !== null, 'getDeliverySummary returns object');
    assert(typeof summary.total_bags === 'number', 'total_bags is number', `got: ${typeof summary.total_bags}`);
    assert(summary.total_bags === 250, 'total_bags = 100 + 150', `got: ${summary.total_bags}`);
    assert(typeof summary.total_amount === 'number', 'total_amount is number');
    assert(typeof summary.total_brokerage === 'number', 'total_brokerage is number');

    // Empty deal summary
    const emptySummary = await db.getDeliverySummary(99999);
    assert(emptySummary.total_bags === 0, 'empty summary total_bags = 0');
    assert(emptySummary.total_amount === 0, 'empty summary total_amount = 0');

    // ══════════════════════════════════════════════════════════════════════
    console.log('\n═══ 10. MARK DEAL PAID (GoodsDelivered.js) ═══');
    // ══════════════════════════════════════════════════════════════════════
    const markResult = await db.markDealPaid(deal1.lastID);
    assert(markResult.success === true, 'markDealPaid returns success');
    const afterMark = (await db.getDeals()).find(x => x.deal_id === deal1.lastID);
    assert(afterMark.payment_status === 'Paid', 'deal payment_status = Paid after markDealPaid');
    const paidDeliveries = await db.getDeliveries({ deal_id: deal1.lastID });
    assert(paidDeliveries.every(d => d.payment_status === 'Paid'), 'all deliveries marked Paid');

    // ══════════════════════════════════════════════════════════════════════
    console.log('\n═══ 11. REPORT DELIVERIES DETAILED (GoodsDelivered.js export) ═══');
    // ══════════════════════════════════════════════════════════════════════
    const report1 = await db.reportDeliveriesDetailed({});
    assert(report1.length === 2, 'reportDeliveriesDetailed() returns all');

    const report2 = await db.reportDeliveriesDetailed({ buyer_name: 'XYZ Traders' });
    assert(report2.length === 2, 'reportDeliveriesDetailed(buyer_name) filters');

    const report3 = await db.reportDeliveriesDetailed({ start_date: '2025-03-22', end_date: '2025-03-30' });
    assert(report3.length === 1, 'reportDeliveriesDetailed(date range) filters', `got: ${report3.length}`);

    const report4 = await db.reportDeliveriesDetailed({ buyer_name: 'Nonexistent' });
    assert(report4.length === 0, 'reportDeliveriesDetailed returns empty for no match');

    // ══════════════════════════════════════════════════════════════════════
    console.log('\n═══ 12. DASHBOARD STATS (Dashboard.js) ═══');
    // ══════════════════════════════════════════════════════════════════════
    const stats = await db.getDashboardStats();
    assert(typeof stats.totalDeals === 'number', 'totalDeals is number');
    assert(stats.totalDeals === 2, 'totalDeals = 2');
    assert(typeof stats.totalBrokerage === 'number', 'totalBrokerage is number');
    assert(typeof stats.pendingBrokerage === 'number', 'pendingBrokerage is number');
    // deal1 is Paid, deal2 is Pending
    assert(stats.pendingBrokerage === 4250, 'pendingBrokerage = only unpaid deal brokerage', `got: ${stats.pendingBrokerage}`);

    // ══════════════════════════════════════════════════════════════════════
    console.log('\n═══ 13. DELETE DEAL (Dashboard.js) ═══');
    // ══════════════════════════════════════════════════════════════════════
    const delResult = await db.deleteDeal(deal1.lastID);
    assert(delResult.success === true, 'deleteDeal returns success');
    const afterDelete = await db.getDeals();
    assert(afterDelete.length === 1, 'getDeals has 1 deal after delete');
    // CASCADE: deliveries should be deleted too
    const orphanDeliveries = await db.getDeliveries({ deal_id: deal1.lastID });
    assert(orphanDeliveries.length === 0, 'CASCADE: deliveries deleted with deal');

    // ══════════════════════════════════════════════════════════════════════
    console.log('\n═══ 14. RESET ALL DATA (DataReset.js) ═══');
    // ══════════════════════════════════════════════════════════════════════
    const resetResult = await db.resetAllData();
    assert(resetResult.success === true, 'resetAllData returns success');
    const afterReset = await db.getDeals();
    assert(afterReset.length === 0, 'no deals after reset');
    const suppAfterReset = await db.getSuppliers();
    assert(suppAfterReset.length === 0, 'no suppliers after reset');
    const buyAfterReset = await db.getBuyers();
    assert(buyAfterReset.length === 0, 'no buyers after reset');

    // ══════════════════════════════════════════════════════════════════════
    console.log('\n════════════════════════════════════════════');
    console.log(`  RESULTS: ${passed} passed, ${failed} failed`);
    console.log('════════════════════════════════════════════');
    if (failed === 0) {
      console.log('  🎉 ALL TESTS PASSED — App is fully compatible with Neon PostgreSQL!\n');
    } else {
      console.log('  ⚠️  Some tests failed — review the output above.\n');
    }

  } catch (err) {
    console.error('\n❌ FATAL ERROR:', err.message);
    console.error(err.stack);
  } finally {
    db.close();
  }
})();
