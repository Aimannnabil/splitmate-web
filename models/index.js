const { sequelize } = require('../config/database');
const { DataTypes } = require('sequelize');

const Session = sequelize.define('Session', {
  sessionName: { type: DataTypes.STRING(120), allowNull: false }
});

const Member = sequelize.define('Member', {
  sessionId: { type: DataTypes.INTEGER, allowNull: false },
  memberName: { type: DataTypes.STRING(100), allowNull: false }
}, { updatedAt: false });

const Order = sequelize.define('Order', {
  sessionId: { type: DataTypes.INTEGER, allowNull: false },
  memberId: { type: DataTypes.INTEGER, allowNull: false },
  itemName: { type: DataTypes.STRING(120), allowNull: false },
  unitPrice: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 0 } },
  quantity: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1 } },
  subtotal: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 0 } }
});

const BillSettings = sequelize.define('BillSettings', {
  sessionId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  taxType: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'percent' },
  taxValue: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  serviceType: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'percent' },
  serviceValue: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  discountType: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'nominal' },
  discountValue: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  additionalCost: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 }
});

Session.hasMany(Member, { foreignKey: 'sessionId', onDelete: 'CASCADE' });
Member.belongsTo(Session, { foreignKey: 'sessionId' });
Session.hasMany(Order, { foreignKey: 'sessionId', onDelete: 'CASCADE' });
Order.belongsTo(Session, { foreignKey: 'sessionId' });
Member.hasMany(Order, { foreignKey: 'memberId', onDelete: 'CASCADE' });
Order.belongsTo(Member, { foreignKey: 'memberId' });
Session.hasOne(BillSettings, { foreignKey: 'sessionId', onDelete: 'CASCADE' });
BillSettings.belongsTo(Session, { foreignKey: 'sessionId' });

module.exports = { sequelize, Session, Member, Order, BillSettings };
