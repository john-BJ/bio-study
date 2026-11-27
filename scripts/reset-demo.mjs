import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const users = await prisma.user.findMany({ where: { role: "student" }, select: { id: true, username: true } });
for (const u of users) {
  await prisma.attempt.deleteMany({ where: { userId: u.id } });
  await prisma.mistakeItem.deleteMany({ where: { userId: u.id } });
  await prisma.reviewItem.deleteMany({ where: { userId: u.id } });
  await prisma.studySession.deleteMany({ where: { userId: u.id } });
  await prisma.checkin.deleteMany({ where: { userId: u.id } });
  await prisma.settings.deleteMany({ where: { userId: u.id } });
}
await prisma.importBatch.deleteMany({});
await prisma.operationLog.deleteMany({});
console.log(`已清空 ${users.length} 个学生的练习数据（题库保留）`);
await prisma.$disconnect();
