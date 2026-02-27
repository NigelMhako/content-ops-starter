import { Role } from '@prisma/client';

import { prisma } from '../src/prisma';

async function seedAdmin() {
  await prisma.user.upsert({
    where: { email: 'admin@contentops.local' },
    update: {
      roles: [Role.ADMIN],
      phone: '+447700900001',
    },
    create: {
      email: 'admin@contentops.local',
      phone: '+447700900001',
      passwordHash: 'replace-with-secure-hash',
      roles: [Role.ADMIN],
    },
  });
}

seedAdmin()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
