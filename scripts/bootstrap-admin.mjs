import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'

function printUsage() {
  console.error('Usage: npm run bootstrap:admin -- --email admin@example.com --password change-me --name "Admin User"')
}

function readArg(flag) {
  const index = process.argv.indexOf(flag)
  if (index === -1) return null
  return process.argv[index + 1] ?? null
}

const email = readArg('--email')
const password = readArg('--password')
const displayName = readArg('--name') ?? 'Admin'

if (!email || !password) {
  printUsage()
  process.exit(1)
}

if (password.length < 6) {
  console.error('Password must be at least 6 characters long.')
  process.exit(1)
}

const prisma = new PrismaClient()

try {
  const existing = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: { id: true }
  })

  if (existing) {
    console.error(`User already exists for ${email.toLowerCase()}.`)
    process.exit(1)
  }

  const now = new Date()
  const encryptedPassword = await bcrypt.hash(password, 12)

  const user = await prisma.user.create({
    data: {
      email: email.toLowerCase(),
      display_name: displayName,
      encrypted_password: encryptedPassword,
      is_admin: true,
      access_level: {},
      last_sign_in_at: now,
      created_at: now,
      updated_at: now
    },
    select: {
      id: true,
      email: true,
      display_name: true
    }
  })

  console.log(`Created admin user ${user.email} (${user.display_name}).`)
} catch (error) {
  console.error('Failed to create admin user.')
  console.error(error)
  process.exitCode = 1
} finally {
  await prisma.$disconnect()
}
