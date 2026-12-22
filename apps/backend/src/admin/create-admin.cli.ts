import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import * as dotenv from 'dotenv';
import { join } from 'path';
import { Pool } from 'pg';
import * as readline from 'readline';
import { Writable } from 'stream';
import { createAdmin } from './create-admin';

dotenv.config({ path: join(process.cwd(), '.env'), quiet: true });

// Pergunta no terminal; com `hidden`, o que é digitado não aparece.
function ask(question: string, hidden = false): Promise<string> {
  if (!process.stdin.isTTY) {
    throw new Error(
      'Sem terminal interativo: defina ADMIN_EMAIL e ADMIN_PASSWORD.',
    );
  }
  let muted = false;
  const output = new Writable({
    write(chunk, encoding, callback) {
      if (!muted) process.stdout.write(chunk, encoding);
      callback();
    },
  });
  const rl = readline.createInterface({
    input: process.stdin,
    output,
    terminal: true,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer);
    });
    muted = hidden;
  });
}

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? (await ask('E-mail: '))).trim();
  const password = process.env.ADMIN_PASSWORD ?? (await ask('Senha: ', true));
  const name = process.env.ADMIN_NAME?.trim();

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
  try {
    const result = await createAdmin(prisma, { email, password, name });
    console.log(
      result === 'created'
        ? 'ADMIN criado.'
        : 'Essa conta já é ADMIN. Nada foi alterado.',
    );
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
