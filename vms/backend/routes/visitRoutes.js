const router = require('express').Router();
const mongoose = require('mongoose');
const QRCode = require('qrcode');
const Visit = require('../models/Visit');
const Host = require('../models/Host');

const HOST_FIELDS = 'name email department phone';
const ALLOWED = ['Approved', 'Rejected', 'Checked-In', 'Checked-Out'];
const SCAN_BLOCKED_MESSAGES = {
  Pending: 'Access Denied: Pass is still Pending Head/Host approval.',
  Rejected: 'Access Denied: Visit request was Rejected.',
};

/**
 * Extracts a plain visit ID from either a raw ID string or a JSON payload.
 * @param {unknown} raw
 * @returns {string}
 */
function parseVisitId(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return '';
  if (text.startsWith('{')) {
    try {
      const parsed = JSON.parse(text);
      return String(parsed?.visitId ?? parsed?.id ?? parsed?._id ?? '').trim();
    } catch {
      return text;
    }
  }
  return text;
}

/**
 * Resolves a Host ObjectId from either an existing hostId or custom hostName/hostDepartment.
 * Auto-creates a Host record when a new host name is entered manually.
 */
async function resolveHost({ hostId, hostName, hostDepartment }) {
  if (hostId && mongoose.isValidObjectId(hostId)) {
    const byId = await Host.findById(hostId);
    if (byId) return byId._id;
  }

  const name = String(hostName ?? '').trim();
  const department = String(hostDepartment ?? '').trim();
  if (!name) {
    const err = new Error('Please enter who you are visiting.');
    err.status = 400;
    throw err;
  }

  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const existing = await Host.findOne({ name: new RegExp(`^${escaped}$`, 'i') });
  if (existing) {
    if (department && !existing.department) {
      existing.department = department;
      await existing.save();
    }
    return existing._id;
  }

  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '') || 'host';
  const uniqueEmail = `${slug}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}@visitors.local`;
  const created = await Host.create({ name, email: uniqueEmail, department: department || undefined, role: 'host' });
  return created._id;
}

// New visitor check-in
router.post('/visits/checkin', async (req, res) => {
  try {
    const { visitorName, visitorPhone, visitorEmail, purpose, hostId, hostName, hostDepartment } = req.body;
    if (![visitorName, visitorPhone, purpose].every((value) => String(value ?? '').trim())) {
      return res.status(400).json({ message: 'Visitor name, phone, and purpose are required.' });
    }
    const resolvedHostId = await resolveHost({ hostId, hostName, hostDepartment });
    const visit = new Visit({
      visitorName: String(visitorName).trim(),
      visitorPhone: String(visitorPhone).trim(),
      visitorEmail: String(visitorEmail ?? '').trim() || undefined,
      purpose: String(purpose).trim(),
      hostId: resolvedHostId,
    });
    visit.qrCodeData = await QRCode.toDataURL(visit._id.toString(), {
      width: 360,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#000000', light: '#ffffff' },
    });
    await visit.save();
    await visit.populate('hostId', HOST_FIELDS);
    req.app.get('io').emit('visit_created', visit);
    req.app.get('io').emit('new_visitor', visit);
    res.status(201).json(visit);
  } catch (e) { res.status(e.status || (e.name === 'ValidationError' ? 400 : 500)).json({ message: e.message }); }
});

// All visits, latest first
router.get('/visits', async (req, res) => {
  try {
    res.json(await Visit.find().populate('hostId', HOST_FIELDS).sort({ checkInTime: -1 }));
  } catch (e) { res.status(500).json({ message: e.message }); }
});

// Single visit (used by the scanner to verify a pass)
router.get('/visits/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid visit ID' });
  }
  try {
    const visit = await Visit.findById(req.params.id).populate('hostId', HOST_FIELDS);
    if (!visit) return res.status(404).json({ message: 'Visit not found' });
    res.json(visit);
  } catch (e) { res.status(500).json({ message: e.message }); }
});

// Only approved passes may enter; a second scan checks the visitor out.
async function handleScan(rawVisitId, req, res) {
  try {
    const visitId = parseVisitId(rawVisitId);
    if (!visitId || !mongoose.isValidObjectId(visitId)) {
      return res.status(404).json({ message: 'Invalid QR Pass' });
    }
    const visit = await Visit.findById(visitId);
    if (!visit) return res.status(404).json({ message: 'Invalid QR Pass' });

    if (SCAN_BLOCKED_MESSAGES[visit.status]) {
      return res.status(403).json({ message: SCAN_BLOCKED_MESSAGES[visit.status], visit });
    }
    if (visit.status === 'Checked-Out') {
      return res.status(409).json({ message: 'Pass already Checked-Out.', visit });
    }

    const expectedStatus = visit.status;
    const nextStatus = expectedStatus === 'Checked-In' ? 'Checked-Out' : 'Checked-In';
    const update = { status: nextStatus };
    if (nextStatus === 'Checked-In') update.checkInTime = new Date();
    if (nextStatus === 'Checked-Out') update.checkOutTime = new Date();
    const updatedVisit = await Visit.findOneAndUpdate(
      { _id: visitId, status: expectedStatus },
      { $set: update },
      { new: true, runValidators: true },
    ).populate('hostId', HOST_FIELDS);
    if (!updatedVisit) {
      return res.status(409).json({ message: 'Pass status changed during scan. Please scan again.' });
    }
    req.app.get('io').emit('status_updated', updatedVisit);
    res.json({
      ...updatedVisit.toObject(),
      message: `${nextStatus}: ${updatedVisit.visitorName}`,
    });
  } catch (e) { res.status(500).json({ message: e.message }); }
}

router.post('/visits/scan', (req, res) => handleScan(req.body?.visitId, req, res));
router.patch('/visits/:id/scan', (req, res) => handleScan(req.params.id, req, res));

// Status update
router.patch('/visits/:id/status', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid visit ID' });
  }
  try {
    const { status } = req.body;
    if (!ALLOWED.includes(status)) return res.status(400).json({ message: 'Invalid status' });
    const update = { status };
    if (status === 'Checked-In') update.checkInTime = new Date();
    if (status === 'Checked-Out') update.checkOutTime = new Date();
    const visit = await Visit.findByIdAndUpdate(req.params.id, update, { new: true })
      .populate('hostId', HOST_FIELDS);
    if (!visit) return res.status(404).json({ message: 'Visit not found' });
    req.app.get('io').emit('status_updated', visit);
    res.json(visit);
  } catch (e) { res.status(500).json({ message: e.message }); }
});

router.delete('/visits/:id', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid visit ID' });
    }
    const visit = await Visit.findByIdAndDelete(req.params.id);
    if (!visit) return res.status(404).json({ message: 'Visit not found' });
    req.app.get('io').emit('visit_deleted', { _id: visit._id });
    res.json({ message: `${visit.visitorName}'s visit was deleted.`, id: visit._id });
  } catch (e) { res.status(500).json({ message: e.message }); }
});

module.exports = router;
