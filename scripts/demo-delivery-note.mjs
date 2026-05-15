import { once } from 'node:events';
import { createServer } from 'node:http';
import { writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';

for (const key of [
  'SLACK_WEBHOOK', 'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET', 'EMAIL_USER', 'EMAIL_PASS', 'DB_URI', 'CLIENT_URL'
]) {
  delete process.env[key];
}
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = randomBytes(32).toString('hex');
const { connectDB, dropDB } = await import('../tests/setup.js');
const { setupUserAndCompany, testCifs } = await import('../tests/helpers.js');
const { default: app } = await import('../src/app.js');
const server = createServer(app);

try {
  await connectDB();
  const { authHeader } = await setupUserAndCompany({
    email: 'operador@example.test',
    user: { name: 'Operador', lastName: 'Demo' },
    company: { name: 'Construcciones Demo' }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${server.address().port}`;

  async function createResource(path, body) {
    const response = await fetch(`${url}${path}`, {
      method: 'POST',
      headers: { ...authHeader, 'content-type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (response.status !== 201) throw new Error(`POST ${path}: HTTP ${response.status}`);
    console.log(`POST ${path} -> 201 Created`);
    return response.json();
  }

  const { client } = await createResource('/api/client', {
    name: 'Cliente Demo',
    email: 'cliente@example.test',
    cif: testCifs[1]
  });
  const { project } = await createResource('/api/project', {
    client: client._id,
    name: 'Reforma de un taller',
    projectCode: 'DEMO-001'
  });
  const { deliveryNote } = await createResource('/api/deliverynote', {
    project: project._id,
    workDate: '2026-11-13T08:00:00.000Z',
    description: 'Recepción de material para el aislamiento del taller.',
    format: 'material',
    material: 'Panel aislante',
    quantity: 24,
    unit: 'unidades'
  });

  const pdf = await fetch(`${url}/api/deliverynote/pdf/${deliveryNote._id}`, { headers: authHeader });
  if (pdf.status !== 200 || pdf.headers.get('content-type') !== 'application/pdf') {
    throw new Error(`GET /api/deliverynote/pdf/:id: HTTP ${pdf.status}, ${pdf.headers.get('content-type')}`);
  }
  const content = Buffer.from(await pdf.arrayBuffer());
  if (content.toString('ascii', 0, 5) !== '%PDF-') throw new Error('La respuesta no contiene un PDF');
  await writeFile(process.argv[2] || 'albaran-demo.pdf', content);
  console.log(`GET /api/deliverynote/pdf/:id -> 200 OK, application/pdf (${content.length} bytes)`);
} finally {
  if (server.listening) await new Promise((resolve) => server.close(resolve));
  await dropDB();
}
