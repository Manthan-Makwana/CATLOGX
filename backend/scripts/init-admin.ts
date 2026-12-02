import dotenv from 'dotenv';
import readline from 'readline/promises';
import { stdin as input, stdout as output } from 'process';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { User } from '../src/models/User.js';
import { hashPassword } from '../src/services/authService.js';

dotenv.config();

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1].trim();
  }
  return undefined;
}

async function run() {
  if (!process.env.MONGODB_URI) {
    console.error('Error: MONGODB_URI is not set in backend/.env');
    process.exit(1);
  }

  let name = getArg('--name') || process.env.ADMIN_NAME;
  let email = getArg('--email') || process.env.ADMIN_EMAIL;
  let password = getArg('--password') || process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    const rl = readline.createInterface({ input, output });
    name = name || (await rl.question('Administrator Name (e.g. Studio Lead): ')) || 'CatalogX Admin';
    email = email || (await rl.question('Administrator Email: '));
    password = password || (await rl.question('Administrator Password (min 8 chars): '));
    rl.close();
  }

  if (!email || !password || password.length < 8) {
    console.error('Valid email and password (minimum 8 characters) are required.');
    process.exit(1);
  }

  await connectDatabase(process.env.MONGODB_URI);

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    console.log(`Administrator account already exists for ${existing.email} (role: ${existing.role}).`);
    await disconnectDatabase();
    return;
  }

  const passwordHash = await hashPassword(password);
  const created = await User.create({
    name: name || 'CatalogX Admin',
    email: email.toLowerCase(),
    passwordHash,
    role: 'admin',
    isActive: true,
  });

  console.log(`Administrator initialized: ${created.email} (ID: ${created._id.toString()})`);
  await disconnectDatabase();
}

run().catch(async (err) => {
  console.error('init-admin failed:', err);
  await disconnectDatabase();
  process.exit(1);
});
