const assert = require('assert').strict;
const { BillCalculator, allocateLargestRemainder } = require('../classes/BillCalculator');

function run(name, fn) {
  fn();
  console.log(`PASS ${name}`);
}

run('example split bill totals Rp121.900 exactly', () => {
  const orders = [
    { memberId: 1, subtotal: 38000 },
    { memberId: 2, subtotal: 35000 },
    { memberId: 3, subtotal: 33000 }
  ];
  const settings = { taxType: 'percent', taxValue: 10, serviceType: 'percent', serviceValue: 5, discountType: 'nominal', discountValue: 0, additionalCost: 0 };
  const calculator = new BillCalculator(orders, settings);
  const result = calculator.calculateFinalBill([1, 2, 3]);
  assert.equal(result.subtotal, 106000);
  assert.equal(result.tax, 10600);
  assert.equal(result.service, 5300);
  assert.equal(result.grandTotal, 121900);
  assert.deepEqual(result.members.map((member) => member.total), [43700, 40250, 37950]);
  assert.equal(result.members.reduce((sum, member) => sum + member.total, 0), result.grandTotal);
  assert.equal(calculator.validateGrandTotal(result), true);
});

run('largest remainder preserves the exact component total', () => {
  const result = allocateLargestRemainder({ 1: 1, 2: 1, 3: 1 }, 100);
  assert.equal(Object.values(result).reduce((sum, value) => sum + value, 0), 100);
});

run('subtotal zero allocations are zero', () => {
  const result = allocateLargestRemainder({ 1: 0, 2: 0, 3: 0 }, 500);
  assert.deepEqual(result, { 1: 0, 2: 0, 3: 0 });
});

run('domain Order calculates subtotal', () => {
  const Order = require('../classes/Order');
  const order = new Order({ itemName: 'Nasi', unitPrice: 30000, quantity: 2, memberId: 1 });
  assert.equal(order.calculateSubtotal(), 60000);
});
