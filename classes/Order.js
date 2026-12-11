class Order {
  constructor({ itemName, unitPrice, quantity, memberId }) {
    this.itemName = itemName;
    this.unitPrice = unitPrice;
    this.quantity = quantity;
    this.memberId = memberId;
  }

  calculateSubtotal() {
    return this.unitPrice * this.quantity;
  }

  validate() {
    if (!this.itemName || !this.itemName.trim()) throw new Error('Nama makanan atau minuman wajib diisi.');
    if (!Number.isInteger(this.unitPrice) || this.unitPrice < 0) throw new Error('Harga satuan tidak valid.');
    if (!Number.isInteger(this.quantity) || this.quantity < 1) throw new Error('Kuantitas minimal 1.');
  }
}

module.exports = Order;
