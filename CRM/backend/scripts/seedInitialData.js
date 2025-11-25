#!/usr/bin/env node
/*
 * One-off seeding utility. This script connects to the configured MongoDB instance
 * and runs the same seedInitialData/ensureBaselineData logic that server.js uses,
 * but it bypasses the SEED_DATABASE / ENSURE_BASELINE_DATA flags so you don't need
 * to toggle environment variables manually. Use --force to wipe demo collections
 * before seeding, or --skip-baseline to avoid the baseline verification pass.
 */

const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');

const envPath = path.resolve(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  require('dotenv').config({ path: envPath });
} else {
  require('dotenv').config();
}

const { seedInitialData, ensureBaselineData } = require('../server');

const parseBoolean = (value) => {
  if (value === undefined || value === null || value === '') {
    return false;
  }
  const normalized = String(value).trim().toLowerCase();
  return ['true', '1', 'yes', 'y', 'on'].includes(normalized);
};

const force = process.argv.includes('--force');
const skipBaseline = process.argv.includes('--skip-baseline');
const shouldEnsureBaseline = !skipBaseline;

(async () => {
  if (parseBoolean(process.env.USE_IN_MEMORY_DB)) {
    console.error('❌ Cannot run persistent seeding while USE_IN_MEMORY_DB=true. Set it to false to seed the real database.');
    process.exit(1);
  }

  if (!process.env.MONGODB_URI) {
    console.error('❌ MONGODB_URI must be defined to run the seed script.');
    process.exit(1);
  }

  try {
    console.log('🔄 Connecting to MongoDB for seeding...');
    await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });

    const seedResult = await seedInitialData({ force, allowDisabled: true });
    let baselineResult = { status: 'skipped', reason: 'baseline_disabled' };

    if (shouldEnsureBaseline) {
      baselineResult = await ensureBaselineData({ force, allowDisabled: true });
    }

    console.log('✅ Seeding script finished', { seed: seedResult, baseline: baselineResult });
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed script failed:', error.message || error);
    await mongoose.connection.close().catch(() => {});
    process.exit(1);
  }
})();
