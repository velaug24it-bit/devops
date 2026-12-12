const path = require('path');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const connectDB = require('./config/db');
const User = require('./models/User');
const seedDemoDataForUser = require('./utils/seedDemoData');
const logActivity = require('./utils/activityLogger');

dotenv.config({ path: path.resolve(__dirname, '.env') });

const DEMO_EMAIL = 'demo@devopspulse.dev';
const DEMO_PASSWORD = 'DemoPass123!';
const DEMO_NAME = 'Aarav Sharma (Demo)';

async function runSeed() {
  try {
    await connectDB();

    let user = await User.findOne({ email: DEMO_EMAIL });
    if (!user) {
      const salt = await bcrypt.genSalt(12);
      const passwordHash = await bcrypt.hash(DEMO_PASSWORD, salt);
      user = await User.create({
        name: DEMO_NAME,
        email: DEMO_EMAIL,
        passwordHash,
        role: 'lead',
      });

      await logActivity({
        userId: user._id,
        action: 'USER_REGISTERED',
        description: `${user.name} registered demo engineering workspace.`,
        resourceType: 'Auth',
        resourceId: user._id,
      });
      console.log(`Created demo user: ${DEMO_EMAIL}`);
    } else {
      console.log(`Demo user already exists: ${DEMO_EMAIL}`);
    }

    const result = await seedDemoDataForUser(user._id);
    if (result.seeded) {
      console.log('Seeded example DevOpsPulse data:', result.counts);
    } else {
      console.log('Demo user already has existing applications; skipping duplicate seed.');
    }

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exit(1);
  }
}

runSeed();
