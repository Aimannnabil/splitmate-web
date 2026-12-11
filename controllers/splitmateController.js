const path = require('path');
const os = require('os');
const { writeFile, mkdir } = require('fs/promises');
const { sequelize, Session, Member, Order, BillSettings } = require('../models');
const DomainOrder = require('../classes/Order');
const { BillCalculator } = require('../classes/BillCalculator');

function renderError(res, error) {
  res.status(error.status || 400).render('pages/error', {
    title: 'Tidak Dapat Memproses Permintaan',
    message: error.message,
    status: error.status || 400
  });
}

async function loadSession(sessionId) {
  const session = await Session.findByPk(sessionId);
  if (!session) {
    const error = new Error('Sesi Split Bill tidak ditemukan.');
    error.status = 404;
    throw error;
  }
  return session;
}

async function getSettings(sessionId) {
  let settings = await BillSettings.findOne({ where: { sessionId } });
  if (!settings) {
    settings = await BillSettings.create({ sessionId });
  }
  return settings;
}

async function dashboard(req, res) {
  try {
    const sessions = await Session.findAll({
      include: [
        { model: Member, attributes: ['id'] },
        { model: Order, attributes: ['subtotal'] }
      ],
      order: [['updatedAt', 'DESC']]
    });
    const sessionRows = sessions.map((session) => {
      const subtotal = session.Orders.reduce((sum, order) => sum + order.subtotal, 0);
      return {
        id: session.id,
        sessionName: session.sessionName,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        memberCount: session.Members.length,
        subtotal
      };
    });
    res.render('pages/dashboard', { title: 'Dashboard', activePage: 'dashboard', sessions: sessionRows });
  } catch (error) {
    renderError(res, error);
  }
}

async function createSession(req, res) {
  try {
    const sessionName = req.body.sessionName?.trim();
    if (!sessionName) throw new Error('Nama sesi wajib diisi.');
    const session = await Session.create({ sessionName });
    await BillSettings.create({ sessionId: session.id });
    res.redirect(`/sessions/${session.id}`);
  } catch (error) {
    renderError(res, error);
  }
}

async function deleteSession(req, res) {
  try {
    const session = await loadSession(req.params.sessionId);
    await session.destroy();
    res.redirect('/');
  } catch (error) {
    renderError(res, error);
  }
}

async function sessionPage(req, res) {
  try {
    const session = await loadSession(req.params.sessionId);
    const [members, orders, settings] = await Promise.all([
      Member.findAll({ where: { sessionId: session.id }, order: [['createdAt', 'ASC'], ['id', 'ASC']] }),
      Order.findAll({ where: { sessionId: session.id }, include: [{ model: Member }], order: [['createdAt', 'ASC'], ['id', 'ASC']] }),
      getSettings(session.id)
    ]);
    const subtotal = orders.reduce((sum, order) => sum + order.subtotal, 0);
    res.render('pages/session', {
      title: session.sessionName,
      activePage: 'session',
      session,
      members,
      orders,
      settings,
      subtotal
    });
  } catch (error) {
    renderError(res, error);
  }
}

async function addMember(req, res) {
  try {
    const session = await loadSession(req.params.sessionId);
    const memberName = req.body.memberName?.trim();
    if (!memberName) throw new Error('Nama anggota wajib diisi.');
    await Member.create({ sessionId: session.id, memberName });
    res.redirect(`/sessions/${session.id}`);
  } catch (error) {
    renderError(res, error);
  }
}

async function deleteMember(req, res) {
  try {
    const session = await loadSession(req.params.sessionId);
    const member = await Member.findOne({ where: { id: req.params.memberId, sessionId: session.id } });
    if (!member) throw new Error('Anggota tidak ditemukan.');
    const orderCount = await Order.count({ where: { memberId: member.id, sessionId: session.id } });
    if (orderCount) throw new Error('Anggota tidak dapat dihapus karena sudah memiliki pesanan.');
    await member.destroy();
    res.redirect(`/sessions/${session.id}`);
  } catch (error) {
    renderError(res, error);
  }
}

async function createOrder(req, res) {
  try {
    const session = await loadSession(req.params.sessionId);
    const unitPrice = Number(req.body.unitPrice);
    const quantity = Number(req.body.quantity);
    const memberId = Number(req.body.memberId);
    const domainOrder = new DomainOrder({
      itemName: req.body.itemName?.trim(),
      unitPrice,
      quantity,
      memberId
    });
    domainOrder.validate();

    const member = await Member.findOne({ where: { id: memberId, sessionId: session.id } });
    if (!member) throw new Error('Anggota pemesan tidak valid untuk sesi ini.');

    await sequelize.transaction(async (transaction) => {
      await Order.create({
        sessionId: session.id,
        memberId,
        itemName: domainOrder.itemName,
        unitPrice,
        quantity,
        subtotal: domainOrder.calculateSubtotal()
      }, { transaction });
    });
    res.redirect(`/sessions/${session.id}`);
  } catch (error) {
    renderError(res, error);
  }
}

async function updateOrder(req, res) {
  try {
    const session = await loadSession(req.params.sessionId);
    const unitPrice = Number(req.body.unitPrice);
    const quantity = Number(req.body.quantity);
    const memberId = Number(req.body.memberId);
    const domainOrder = new DomainOrder({
      itemName: req.body.itemName?.trim(),
      unitPrice,
      quantity,
      memberId
    });
    domainOrder.validate();

    const member = await Member.findOne({ where: { id: memberId, sessionId: session.id } });
    if (!member) throw new Error('Anggota pemesan tidak valid untuk sesi ini.');

    await sequelize.transaction(async (transaction) => {
      const order = await Order.findOne({ where: { id: req.params.orderId, sessionId: session.id }, transaction });
      if (!order) throw new Error('Pesanan tidak ditemukan.');
      await order.update({
        memberId,
        itemName: domainOrder.itemName,
        unitPrice,
        quantity,
        subtotal: domainOrder.calculateSubtotal()
      }, { transaction });
    });
    res.redirect(`/sessions/${session.id}`);
  } catch (error) {
    renderError(res, error);
  }
}

async function deleteOrder(req, res) {
  try {
    const session = await loadSession(req.params.sessionId);
    await sequelize.transaction(async (transaction) => {
      const order = await Order.findOne({ where: { id: req.params.orderId, sessionId: session.id }, transaction });
      if (!order) throw new Error('Pesanan tidak ditemukan.');
      await order.destroy({ transaction });
    });
    res.redirect(`/sessions/${session.id}`);
  } catch (error) {
    renderError(res, error);
  }
}

async function saveSettings(req, res) {
  try {
    const session = await loadSession(req.params.sessionId);
    const settings = await getSettings(session.id);
    const taxType = req.body.taxType === 'nominal' ? 'nominal' : 'percent';
    const serviceType = req.body.serviceType === 'nominal' ? 'nominal' : 'percent';
    const discountType = req.body.discountType === 'percent' ? 'percent' : 'nominal';
    const taxValue = Number(req.body.taxValue);
    const serviceValue = Number(req.body.serviceValue);
    const discountValue = Number(req.body.discountValue);
    const additionalCost = Number(req.body.additionalCost);
    const values = [taxValue, serviceValue, discountValue, additionalCost];
    if (values.some((value) => !Number.isInteger(value) || value < 0)) {
      throw new Error('Nilai pajak, service, diskon, dan biaya tambahan tidak boleh negatif.');
    }
    if (taxType === 'percent' && taxValue > 100) throw new Error('Persentase pajak tidak boleh melebihi 100%.');
    if (serviceType === 'percent' && serviceValue > 100) throw new Error('Persentase service charge tidak boleh melebihi 100%.');
    if (discountType === 'percent' && discountValue > 100) throw new Error('Persentase diskon tidak boleh melebihi 100%.');

    const [orders, members] = await Promise.all([
      Order.findAll({ where: { sessionId: session.id } }),
      Member.findAll({ where: { sessionId: session.id } })
    ]);
    const proposedSettings = {
      taxType,
      taxValue,
      serviceType,
      serviceValue,
      discountType,
      discountValue,
      additionalCost
    };
    const calculator = new BillCalculator(orders.map((order) => order.toJSON()), proposedSettings);
    const result = calculator.calculateFinalBill(members.map((member) => member.id));
    if (!calculator.validateGrandTotal(result)) return;

    const subtotalBeforeDiscount = result.subtotal + result.tax + result.service + result.additional;
    if (result.discount > subtotalBeforeDiscount) throw new Error('Diskon tidak boleh melebihi jumlah tagihan.');
    await settings.update({ taxType, taxValue, serviceType, serviceValue, discountType, discountValue, additionalCost });
    res.redirect(`/sessions/${session.id}/result`);
  } catch (error) {
    renderError(res, error);
  }
}

async function resultPage(req, res) {
  try {
    const session = await loadSession(req.params.sessionId);
    const [members, orders, settings] = await Promise.all([
      Member.findAll({ where: { sessionId: session.id }, order: [['memberName', 'ASC']] }),
      Order.findAll({ where: { sessionId: session.id }, include: [{ model: Member }] }),
      getSettings(session.id)
    ]);
    if (!members.length) throw new Error('Tambahkan minimal satu anggota sebelum menghitung tagihan.');

    const calculator = new BillCalculator(orders.map((order) => order.toJSON()), settings.toJSON());
    const result = calculator.calculateFinalBill(members.map((member) => member.id));
    calculator.validateGrandTotal(result);

    const memberById = new Map(members.map((member) => [member.id, member]));
    const memberResults = result.members.map((item) => ({
      ...item,
      member: memberById.get(item.memberId),
      orders: orders.filter((order) => order.memberId === item.memberId)
    }));
    res.render('pages/result', {
      title: `Hasil ${session.sessionName}`,
      activePage: 'session',
      session,
      settings,
      result,
      memberResults
    });
  } catch (error) {
    renderError(res, error);
  }
}

async function exportCsv(req, res) {
  try {
    const session = await loadSession(req.params.sessionId);
    const [members, orders, settings] = await Promise.all([
      Member.findAll({ where: { sessionId: session.id }, order: [['memberName', 'ASC']] }),
      Order.findAll({ where: { sessionId: session.id }, include: [{ model: Member }] }),
      getSettings(session.id)
    ]);
    const calculator = new BillCalculator(orders.map((order) => order.toJSON()), settings.toJSON());
    const result = calculator.calculateFinalBill(members.map((member) => member.id));
    calculator.validateGrandTotal(result);

    const lines = ['Nama Anggota,Pesanan,Kuantitas,Harga Satuan,Subtotal Anggota,Pajak,Service Charge,Diskon,Biaya Tambahan,Total Akhir'];
    const memberById = new Map(members.map((member) => [member.id, member]));
    for (const item of result.members) {
      const member = memberById.get(item.memberId);
      const memberOrders = orders.filter((order) => order.memberId === item.memberId);
      if (!memberOrders.length) {
        lines.push([member.memberName, '-', 0, 0, item.subtotal, item.tax, item.service, item.discount, item.additional, item.total].join(','));
      } else {
        memberOrders.forEach((order) => {
          lines.push([
            member.memberName,
            `"${order.itemName.replace(/"/g, '""')}"`,
            order.quantity,
            order.unitPrice,
            item.subtotal,
            item.tax,
            item.service,
            item.discount,
            item.additional,
            item.total
          ].join(','));
        });
      }
    }
    lines.push(['TOTAL','', '', '', result.subtotal, result.tax, result.service, result.discount, result.additional, result.grandTotal].join(','));

    const reportDir = path.join(os.tmpdir(), 'splitmate-reports');
    await mkdir(reportDir, { recursive: true });
    const filePath = path.join(reportDir, `splitbill-${session.id}.csv`);
    await writeFile(filePath, lines.join('\n'), 'utf8');
    res.download(filePath);
  } catch (error) {
    renderError(res, error);
  }
}

module.exports = {
  dashboard, createSession, deleteSession, sessionPage, addMember, deleteMember,
  createOrder, updateOrder, deleteOrder, saveSettings, resultPage, exportCsv
};
