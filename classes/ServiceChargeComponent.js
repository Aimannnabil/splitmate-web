const BillComponent = require('./BillComponent');

class ServiceChargeComponent extends BillComponent {
  calculate() {
    if (this.type === 'percent') return Math.round(this.subtotal * this.value / 100);
    return this.value;
  }
}

module.exports = ServiceChargeComponent;
