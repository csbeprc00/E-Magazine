// Creates the audit's test accounts in the TEST database only (refuses any other database).
// Passwords are test values for this local audit; override with env vars if you like.
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
if (!/beprc_newsletter_test/.test(process.env.DATABASE_URL || "")) { console.error("Refusing: DATABASE_URL is not the test database"); process.exit(1); }
const prisma = new PrismaClient();
export const ACCOUNTS = [
  { email: "audit-admin@test.local", name: "Audit Admin", role: "ADMIN", password: process.env.TEST_ADMIN_PASSWORD || "Audit-Admin-Pass-2026!" },
  { email: "audit-editor@test.local", name: "Audit Editor", role: "EDITOR", password: process.env.TEST_EDITOR_PASSWORD || "Audit-Editor-Pass-2026!" },
];
for (const a of ACCOUNTS) {
  const passwordHash = await bcrypt.hash(a.password, 10);
  await prisma.user.upsert({ where: { email: a.email }, update: { passwordHash, role: a.role, active: true }, create: { email: a.email, name: a.name, role: a.role, passwordHash } });
  console.log("ready:", a.email, a.role);
}
await prisma.$disconnect();
