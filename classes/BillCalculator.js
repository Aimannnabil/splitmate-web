const TaxComponent = require('./TaxComponent');
const ServiceChargeComponent = require('./ServiceChargeComponent');

function allocateLargestRemainder(memberSubtotals, totalComponent) {
  const totalSubtotal = Object.values(memberSubtotals).reduce((sum, value) => sum + value, 0);
  if (totalSubtotal === 0 || totalComponent === 0) {
    const result = {};
    Object.keys(memberSubtotals).forEach((memberId) => { result[memberId] = 0; });
    return result;
  }

  const allocations = {};
  const remainderRows = [];
  let allocated = 0;
  Object.keys(memberSubtotals).forEach((memberId) => {
    const exact = totalComponent * memberSubtotals[memberId] / totalSubtotal;
    const base = Math.floor(exact);
    allocations[memberId] = base;
    allocated += base;
    remainderRows.push({ memberId, remainder: exact - base });
  });

  remainderRows
    .sort((a, b) => b.remainder - a.remainder || Number(a.memberId) - Number(b.memberId))
    .slice(0, totalComponent - allocated)
    .forEach((row) => { allocations[row.memberId]++; });
  return allocations;
}

class BillCalculator {
  constructor(orders, billSettings) {
    this.orders = orders;
    this.billSettings = billSettings;
  }

  calculateMemberSubtotals() {
    const subtotals = {};
    this.orders.forEach((order) => {
      subtotals[order.memberId] = (subtotals[order.memberId] || 0) + order.subtotal;
    });
    return subtotals;
  }

  getSubtotalTotal(memberSubtotals) {
    return Object.values(memberSubtotals).reduce((sum, value) => sum + value, 0);
  }

  calculateTax(memberSubtotals) {
    const subtotal = this.getSubtotalTotal(memberSubtotals);
    const setting = this.billSettings;
    const taxTotal = new TaxComponent(subtotal, setting.taxValue || 0, setting.taxType).calculate();
    return { total: taxTotal, byMember: allocateLargestRemainder(memberSubtotals, taxTotal) };
  }

  calculateServiceCharge(memberSubtotals) {
    const subtotal = this.getSubtotalTotal(memberSubtotals);
    const setting = this.billSettings;
    const serviceTotal = new ServiceChargeComponent(subtotal, setting.serviceValue || 0, setting.serviceType).calculate();
    return { total: serviceTotal, byMember: allocateLargestRemainder(memberSubtotals, serviceTotal) };
  }

  calculateDiscount(memberSubtotals) {
    const subtotal = this.getSubtotalTotal(memberSubtotals);
    const setting = this.billSettings;
    const discountTotal = setting.discountType === 'percent'
      ? Math.round(subtotal * (setting.discountValue || 0) / 100)
      : (setting.discountValue || 0);
    return { total: discountTotal, byMember: allocateLargestRemainder(memberSubtotals, discountTotal) };
  }

  calculateFinalBill(memberIds) {
    const memberSubtotals = this.calculateMemberSubtotals();
    memberIds.forEach((memberId) => {
      if (!(memberId in memberSubtotals)) memberSubtotals[memberId] = 0;
    });

    const tax = this.calculateTax(memberSubtotals);
    const service = this.calculateServiceCharge(memberSubtotals);
    const discount = this.calculateDiscount(memberSubtotals);
    const additional = Number(this.billSettings.additionalCost || 0);
    const additionalByMember = allocateLargestRemainder(memberSubtotals, additional);

    const members = memberIds.map((memberId) => {
      const subtotal = memberSubtotals[memberId] || 0;
      const taxAmount = tax.byMember[memberId] || 0;
      const serviceAmount = service.byMember[memberId] || 0;
      const discountAmount = discount.byMember[memberId] || 0;
      const additionalAmount = additionalByMember[memberId] || 0;
      return {
        memberId,
        subtotal,
        tax: taxAmount,
        service: serviceAmount,
        discount: discountAmount,
        additional: additionalAmount,
        total: subtotal + taxAmount + serviceAmount + additionalAmount - discountAmount
      };
    });

    const subtotalTotal = this.getSubtotalTotal(memberSubtotals);
    const grandTotal = subtotalTotal + tax.total + service.total + additional - discount.total;
    return {
      memberSubtotals,
      members,
      subtotal: subtotalTotal,
      tax: tax.total,
      service: service.total,
      discount: discount.total,
      additional,
      grandTotal
    };
  }

  validateGrandTotal(result) {
    const sum = result.members.reduce((total, member) => total + member.total, 0);
    if (sum !== result.grandTotal) {
      throw new Error(`Validasi gagal: total anggota Rp${sum} tidak sama dengan grand total Rp${result.grandTotal}.`);
    }
    if (result.members.some((member) => member.total < 0)) {
      throw new Error('Total pembayaran anggota tidak boleh negatif.');
    }
    return true;
  }
}

module.exports = { BillCalculator, allocateLargestRemainder };
