// One account per role for trying the app locally: <role>@galopia.local, password 123456789.
// Everyone is a fan, so each account is a fan plus its role. Running it again puts each account
// back to its role and password. Usage: pnpm db:demo-accounts
//
// The password is in a public repository, so this refuses to run in production: there the
// accounts would be a way in, the admin's above all.
import { hashPassword } from 'better-auth/crypto';
import { createPrismaClient } from '../dist/src/index.js';

const PASSWORD = '123456789';
const ROLES = ['fan', 'rider', 'owner', 'organiser', 'official', 'admin'];

if (process.env.NODE_ENV === 'production') {
  console.error('Demo accounts are for local use, not in production: their password is public.');
  process.exit(1);
}

const db = createPrismaClient();
try {
  // Better Auth's own hashing, the same version as the API's, so the API accepts the password.
  const password = await hashPassword(PASSWORD);
  for (const role of ROLES) {
    const id = `demo-${role}`;
    const email = `${role}@galopia.local`;
    const user = {
      name: role[0]!.toUpperCase() + role.slice(1),
      role: role === 'fan' ? 'fan' : `fan,${role}`,
      emailVerified: true,
    };
    const { id: userId } = await db.user.upsert({
      where: { email },
      update: user,
      create: { id, email, ...user },
    });
    await db.account.deleteMany({ where: { userId, providerId: 'credential' } });
    await db.account.create({
      data: {
        id: `${id}-credential`,
        accountId: userId,
        providerId: 'credential',
        userId,
        password,
      },
    });
  }
  console.log(
    `Demo accounts ready: ${ROLES.map((r) => `${r}@galopia.local`).join(', ')}; password ${PASSWORD}.`,
  );
} finally {
  await db.$disconnect();
}
