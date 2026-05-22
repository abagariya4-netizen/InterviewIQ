const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function main() {
  const hashedPassword = await bcrypt.hash('Test1234', 10);
  
  const user = await prisma.user.upsert({
    where: { email: 'test@test.com' },
    update: { password: hashedPassword },
    create: {
      email: 'test@test.com',
      name: 'Test User',
      password: hashedPassword,
    },
  });
  
  console.log('✅ Test user created:', user.email);
}

main()
  .catch((e) => {
    console.error('❌ Error:', e.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
