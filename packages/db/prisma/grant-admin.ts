// Makes an existing account an admin: how the first admin is made, since only admins can
// grant roles through the app. Usage: pnpm db:grant-admin <email or +216 phone number>
import { createPrismaClient } from '../dist/src/index.js';

// The API's role order (apps/api/src/auth/roles.ts), kept so stored roles read the same.
const ROLES = ['fan', 'rider', 'owner', 'organiser', 'official', 'admin'];

const who = process.argv[2]?.trim();
if (!who) {
  console.error('Usage: pnpm db:grant-admin <email or +216 phone number>');
  process.exit(2);
}

const db = createPrismaClient();
try {
  const phone = who.replace(/[\s().-]/g, '');
  const user = await db.user.findFirst({
    where: who.includes('@') ? { email: who.toLowerCase() } : { phoneNumber: phone },
  });
  if (!user) {
    console.error(`No account uses ${who}. Sign up in the app first, then run this again.`);
    process.exitCode = 1;
  } else {
    const roles = new Set([...user.role.split(','), 'admin']);
    await db.user.update({
      where: { id: user.id },
      data: { role: ROLES.filter((r) => roles.has(r)).join(',') },
    });
    console.log(`${user.name} is now an admin.`);
  }
} finally {
  await db.$disconnect();
}
