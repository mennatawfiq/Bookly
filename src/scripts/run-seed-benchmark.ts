import { main, prisma } from './seed-benchmark';

main()
  .catch((error) => {
    console.error('Benchmark seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
