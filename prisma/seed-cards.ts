import { PrismaClient } from "@prisma/client";
import { fetchDoithecaoFees } from "../src/lib/card-service";

const prisma = new PrismaClient();

async function main() {
  console.log("Syncing card discount rates from Doithecao.com...");
  const liveFees = await fetchDoithecaoFees();

  if (liveFees && liveFees.length > 0) {
    const activePairs = new Set<string>();
    for (const item of liveFees) {
      activePairs.add(`${item.telco}_${item.value}`);
      await prisma.cardDiscount.upsert({
        where: {
          telco_amount: {
            telco: item.telco,
            amount: item.value,
          },
        },
        update: {
          discount: item.fees,
          isActive: true,
        },
        create: {
          telco: item.telco,
          amount: item.value,
          discount: item.fees,
          isActive: true,
        },
      });
    }

    const allRows = await prisma.cardDiscount.findMany();
    for (const row of allRows) {
      if (!activePairs.has(`${row.telco}_${row.amount}`)) {
        await prisma.cardDiscount.update({
          where: { id: row.id },
          data: { isActive: false },
        });
      }
    }
    console.log(`Synced ${liveFees.length} live rates from Doithecao.com successfully.`);
    return;
  }

  console.warn("Could not reach Doithecao.com, skipping seed override.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
