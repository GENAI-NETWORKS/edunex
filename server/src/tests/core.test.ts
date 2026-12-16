import 'dotenv/config';
import assert from 'node:assert/strict';
import http from 'node:http';
import app from '../app';
import { prisma } from '../config/prisma';
import { studentsService } from '../modules/students/students.service';
import { attendanceService } from '../modules/attendance/attendance.service';

let server: http.Server;
let baseUrl: string;

const request = async (path: string, options: RequestInit = {}) => {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  const body = (await res.json().catch(() => ({}))) as any;
  return { status: res.status, body };
};

async function runTests() {
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address() as { port: number };
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });

  console.log(`\n🧪 Running NGN Campus CRM core tests against ${baseUrl}...\n`);

  let passed = 0;
  const test = async (name: string, fn: () => Promise<void>) => {
    try {
      await fn();
      console.log(`  ✅ ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ ${name}`);
      throw err;
    }
  };

  try {
    // 1. Auth Tests
    let accessToken = '';
    let refreshToken = '';

    await test('Auth: rejects unauthenticated access to protected route (401)', async () => {
      const res = await request('/api/enquiries');
      assert.equal(res.status, 401);
    });

    await test('Auth: rejects invalid password (401)', async () => {
      const res = await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'admin@ngn.com', password: 'WrongPassword!' }),
      });
      assert.equal(res.status, 401);
    });

    await test('Auth: logs in seeded admin and returns JWT tokens', async () => {
      const res = await request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'admin@ngn.com', password: 'Admin@123' }),
      });
      assert.equal(res.status, 200);
      assert.ok(res.body.data.accessToken);
      assert.ok(res.body.data.refreshToken);
      assert.equal(res.body.data.user.role, 'ADMIN');
      accessToken = res.body.data.accessToken;
      refreshToken = res.body.data.refreshToken;
    });

    await test('Auth: rotates refresh token', async () => {
      const res = await request('/api/auth/refresh', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
      assert.equal(res.status, 200);
      assert.ok(res.body.data.accessToken);
      assert.notEqual(res.body.data.refreshToken, refreshToken);
    });

    // 2. Enquiry-to-Student Conversion Test
    const adminUser = await prisma.user.findUnique({ where: { email: 'admin@ngn.com' } });
    assert.ok(adminUser);

    await test('Conversion: converts enquiry to student with NGN-YYYY-NNNN code & blocks duplicate conversion', async () => {
      const enquiry = await prisma.enquiry.create({
        data: {
          name: 'Test Conversion Lead',
          phone: '9999988888',
          coursesInterested: ['Python Programming'],
          source: 'WEBSITE',
          leadStatus: 'NEGOTIATION',
        },
      });

      let studentId: string | undefined;
      try {
        const student = await studentsService.convertFromEnquiry(enquiry.id, {}, adminUser.id);
        studentId = student.id;
        assert.match(student.studentCode, /^NGN-\d{4}-\d{4}$/);
        assert.equal(student.name, 'Test Conversion Lead');

        const updatedEnquiry = await prisma.enquiry.findUnique({ where: { id: enquiry.id } });
        assert.equal(updatedEnquiry?.leadStatus, 'ENROLLED');

        // Attempt duplicate conversion
        await assert.rejects(
          () => studentsService.convertFromEnquiry(enquiry.id, {}, adminUser.id),
          (err: any) => err.statusCode === 409
        );
      } finally {
        if (studentId) await prisma.student.delete({ where: { id: studentId } }).catch(() => {});
        await prisma.enquiry.delete({ where: { id: enquiry.id } }).catch(() => {});
      }
    });

    // 3. Attendance Duplicate Prevention Test
    await test('Attendance: prevents duplicate session for same batch & date (409)', async () => {
      const batch = await prisma.batch.findFirst();
      assert.ok(batch, 'Seeded batch must exist');
      const testDate = '2099-12-31';

      const session = await attendanceService.createSession({
        batchId: batch.id,
        date: testDate,
        sessionType: 'CLASS',
        markedById: adminUser.id,
      });
      assert.ok(session?.id);

      try {
        await assert.rejects(
          () =>
            attendanceService.createSession({
              batchId: batch.id,
              date: testDate,
              sessionType: 'CLASS',
              markedById: adminUser.id,
            }),
          (err: any) => err.statusCode === 409
        );
      } finally {
        await prisma.attendance.deleteMany({ where: { sessionId: session!.id } });
        await prisma.attendanceSession.delete({ where: { id: session!.id } });
      }
    });

    console.log(`\n🎉 All ${passed} core tests passed!\n`);
  } finally {
    server.close();
    await prisma.$disconnect();
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
