class BillComponent {
  constructor(subtotal, value, type = 'nominal') {
    this.subtotal = subtotal;
    this.value = value;
    this.type = type;
  }

  calculate() {
    throw new Error('calculate() must be implemented');
  }
}

module.exports = BillComponent;
