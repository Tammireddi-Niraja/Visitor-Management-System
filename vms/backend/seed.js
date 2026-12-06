require('dotenv').config();
const mongoose = require('mongoose');
const Host = require('./models/Host');

const SAMPLE_HOSTS = [
  { name: 'Asha Rao', email: 'asha@company.com', phone: '9000000001', department: 'Engineering', role: 'host' },
  { name: 'Vikram Shah', email: 'vikram@company.com', phone: '9000000002', department: 'Sales', role: 'host' },
  { name: 'Priya Menon', email: 'priya@company.com', phone: '9000000003', department: 'Product', role: 'host' },
  { name: 'Rohan Verma', email: 'rohan@company.com', phone: '9000000004', department: 'Operations', role: 'host' },
];

/**
 * Inserts default sample hosts if the Host collection is currently empty.
 * @returns {Promise<boolean>} Whether default hosts were inserted.
 */
async function seedHostsIfEmpty() {
  const count = await Host.countDocuments();
  if (count > 0) return false;
  await Host.insertMany(SAMPLE_HOSTS);
  console.log(`Seeded ${SAMPLE_HOSTS.length} default hosts`);
  return true;
}

if (require.main === module) {
  (async () => {
    try {
      await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/visitor_management');
      await seedHostsIfEmpty();
    } catch (e) {
      console.error('Host seeding failed:', e.message);
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect();
    }
  })();
}

module.exports = { SAMPLE_HOSTS, seedHostsIfEmpty };
