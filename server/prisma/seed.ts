import { PrismaClient, Role, LeadSource, LeadStatus, LeadScore, PreferredMode, CurrentStatus, BatchStatus, PaymentMode, AttendanceStatus, SessionType } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { subDays, addDays, subMonths, format } from 'date-fns';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding NGN Campus CRM...\n');

  // ─── SETTINGS ───────────────────────────────────────
  await prisma.setting.createMany({
    data: [
      { key: 'company_name', value: 'Neural Gen-AI Networks' },
      { key: 'company_address', value: '12, Tech Park, Coimbatore - 641001, Tamil Nadu' },
      { key: 'company_phone', value: '+91-98765-43210' },
      { key: 'company_gst', value: '33AAAPN1234A1Z5' },
      { key: 'receipt_prefix', value: 'NGN-RCP' },
      { key: 'receipt_sequence', value: '0' },
      { key: 'attendance_threshold', value: '75' },
    ],
    skipDuplicates: true,
  });

  // ─── MESSAGE TEMPLATES ───────────────────────────────
  await prisma.messageTemplate.createMany({
    data: [
      { name: 'Welcome Follow-up', type: 'WHATSAPP', body: 'Hi {{name}}! 👋 Thank you for your interest in {{course}} at Neural Gen-AI Networks. Our counselor will call you shortly. Feel free to WhatsApp us anytime!' },
      { name: 'Demo Reminder', type: 'WHATSAPP', body: 'Hi {{name}}, this is a reminder for your FREE demo session on {{demo_date}} at Neural Gen-AI Networks. Looking forward to seeing you! 🎓' },
      { name: 'Absentee Alert', type: 'WHATSAPP', body: 'Hi {{name}}, we noticed you were absent from your {{course}} class today. Please attend regularly to maintain your attendance percentage. Contact us if you need help.' },
      { name: 'Fee Due Reminder', type: 'WHATSAPP', body: 'Hi {{name}}, your fee installment of ₹{{amount}} was due on {{due_date}}. Please pay at the earliest to avoid any issues. Contact: +91-98765-43210' },
      { name: 'Enrollment Confirmation', type: 'WHATSAPP', body: 'Congratulations {{name}}! 🎉 You are now enrolled in {{course}} at Neural Gen-AI Networks. Your Student ID: {{student_id}}. Batch starts: {{start_date}}. Best of luck!' },
    ],
    skipDuplicates: true,
  });

  // ─── USERS ───────────────────────────────────────────
  const hash = (pw: string) => bcrypt.hashSync(pw, 12);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@ngn.com' },
    update: {},
    create: { name: 'Admin NGN', email: 'admin@ngn.com', passwordHash: hash('Admin@123'), role: 'ADMIN', phone: '9876543210' },
  });

  const counselor1 = await prisma.user.upsert({
    where: { email: 'priya@ngn.com' },
    update: {},
    create: { name: 'Priya Sharma', email: 'priya@ngn.com', passwordHash: hash('Priya@123'), role: 'COUNSELOR', phone: '9876543211' },
  });

  const counselor2 = await prisma.user.upsert({
    where: { email: 'arjun@ngn.com' },
    update: {},
    create: { name: 'Arjun Kumar', email: 'arjun@ngn.com', passwordHash: hash('Arjun@123'), role: 'COUNSELOR', phone: '9876543212' },
  });

  const trainer1 = await prisma.user.upsert({
    where: { email: 'ravi@ngn.com' },
    update: {},
    create: { name: 'Ravi Krishnan', email: 'ravi@ngn.com', passwordHash: hash('Ravi@123'), role: 'TRAINER', phone: '9876543213' },
  });

  const trainer2 = await prisma.user.upsert({
    where: { email: 'meena@ngn.com' },
    update: {},
    create: { name: 'Meena Pillai', email: 'meena@ngn.com', passwordHash: hash('Meena@123'), role: 'TRAINER', phone: '9876543214' },
  });

  const accounts = await prisma.user.upsert({
    where: { email: 'accounts@ngn.com' },
    update: {},
    create: { name: 'Accounts NGN', email: 'accounts@ngn.com', passwordHash: hash('Accounts@123'), role: 'ACCOUNTS', phone: '9876543215' },
  });

  console.log('✅ Users created');

  // ─── COURSES ──────────────────────────────────────────
  const coursesData = [
    { name: 'Full Stack Web Development', category: 'Web Dev', durationWeeks: 24, fee: 35000, syllabusSummary: 'HTML, CSS, JS, React, Node.js, MongoDB, PostgreSQL, Deployment' },
    { name: 'Python Programming', category: 'Programming', durationWeeks: 12, fee: 18000, syllabusSummary: 'Python basics, OOP, file handling, Django, Flask, automation' },
    { name: 'Data Science with Python', category: 'Data Science', durationWeeks: 20, fee: 30000, syllabusSummary: 'Pandas, NumPy, Matplotlib, Seaborn, Scikit-learn, SQL, Power BI' },
    { name: 'AI & Machine Learning', category: 'AI/ML', durationWeeks: 24, fee: 40000, syllabusSummary: 'ML algorithms, Deep Learning, TensorFlow, PyTorch, Model deployment' },
    { name: 'Generative AI & LLMs', category: 'AI/ML', durationWeeks: 16, fee: 45000, syllabusSummary: 'LLMs, Prompt Engineering, RAG, LangChain, Fine-tuning, OpenAI API' },
    { name: 'Cloud & DevOps', category: 'Cloud', durationWeeks: 20, fee: 35000, syllabusSummary: 'AWS/Azure/GCP, Docker, Kubernetes, CI/CD, Terraform, Jenkins' },
    { name: 'Cyber Security', category: 'Security', durationWeeks: 20, fee: 32000, syllabusSummary: 'Ethical hacking, VAPT, Network security, SIEM, Compliance' },
    { name: 'Java Full Stack', category: 'Programming', durationWeeks: 24, fee: 32000, syllabusSummary: 'Core Java, Spring Boot, Microservices, React, MySQL, Deployment' },
  ];

  const courses: any[] = [];
  for (const c of coursesData) {
    const course = await prisma.course.upsert({
      where: { name: c.name },
      update: {},
      create: c,
    });
    courses.push(course);
  }
  console.log('✅ Courses created');

  // ─── BATCHES ──────────────────────────────────────────
  const batch1 = await prisma.batch.create({
    data: {
      batchName: 'FSWDJAN25-WE',
      courseId: courses[0].id,
      trainerId: trainer1.id,
      startDate: new Date('2025-01-06'),
      endDate: new Date('2025-06-28'),
      daysOfWeek: ['Mon', 'Wed', 'Fri'],
      timing: '10:00 AM - 1:00 PM',
      mode: 'OFFLINE',
      capacity: 20,
      status: 'RUNNING',
    },
  });

  const batch2 = await prisma.batch.create({
    data: {
      batchName: 'AIMLMAR25-WD',
      courseId: courses[3].id,
      trainerId: trainer2.id,
      startDate: new Date('2025-03-03'),
      endDate: new Date('2025-08-30'),
      daysOfWeek: ['Tue', 'Thu', 'Sat'],
      timing: '2:00 PM - 5:00 PM',
      mode: 'HYBRID',
      capacity: 15,
      status: 'RUNNING',
    },
  });

  const batch3 = await prisma.batch.create({
    data: {
      batchName: 'PYTNOV25-EVE',
      courseId: courses[1].id,
      trainerId: trainer1.id,
      startDate: new Date('2025-11-01'),
      endDate: new Date('2026-01-31'),
      daysOfWeek: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
      timing: '6:00 PM - 8:00 PM',
      mode: 'ONLINE',
      capacity: 25,
      status: 'RUNNING',
    },
  });

  const batch4 = await prisma.batch.create({
    data: {
      batchName: 'GENAI-DEC25',
      courseId: courses[4].id,
      trainerId: trainer2.id,
      startDate: new Date('2025-12-01'),
      endDate: new Date('2026-03-31'),
      daysOfWeek: ['Sat', 'Sun'],
      timing: '10:00 AM - 2:00 PM',
      mode: 'OFFLINE',
      capacity: 20,
      status: 'UPCOMING',
    },
  });

  console.log('✅ Batches created');

  // ─── SAMPLE ENQUIRIES ─────────────────────────────────
  const enquiryNames = [
    ['Rahul Verma', '9123456701'], ['Sneha Patel', '9123456702'], ['Kiran Nair', '9123456703'],
    ['Divya Menon', '9123456704'], ['Arun Singh', '9123456705'], ['Pooja Reddy', '9123456706'],
    ['Vikas Joshi', '9123456707'], ['Anjali Gupta', '9123456708'], ['Rohit Kumar', '9123456709'],
    ['Nisha Sharma', '9123456710'], ['Suresh Babu', '9123456711'], ['Kavitha Raj', '9123456712'],
    ['Deepak Nair', '9123456713'], ['Preethi KS', '9123456714'], ['Sanjay Mehta', '9123456715'],
    ['Lakshmi R', '9123456716'], ['Arvind Pillai', '9123456717'], ['Sindhu V', '9123456718'],
    ['Madhu Kumar', '9123456719'], ['Asha Krishnan', '9123456720'], ['Vijay Anand', '9123456721'],
    ['Rekha M', '9123456722'], ['Sunil Rajan', '9123456723'], ['Geetha Rao', '9123456724'],
    ['Mahesh Pandey', '9123456725'], ['Swathi N', '9123456726'], ['Rajan Iyer', '9123456727'],
    ['Kamala D', '9123456728'], ['Naveen RP', '9123456729'], ['Saranya KP', '9123456730'],
    ['Bala Krishna', '9123456731'], ['Uma Devi', '9123456732'], ['Kartik Raja', '9123456733'],
    ['Meghana S', '9123456734'], ['Anil Rao', '9123456735'], ['Padma Latha', '9123456736'],
    ['Harish VK', '9123456737'], ['Shobha M', '9123456738'], ['Girish T', '9123456739'],
    ['Mythili R', '9123456740'],
  ];

  const statuses: LeadStatus[] = ['NEW', 'NEW', 'CONTACTED', 'CONTACTED', 'INTERESTED', 'INTERESTED', 'DEMO_SCHEDULED', 'DEMO_ATTENDED', 'NEGOTIATION', 'LOST', 'ON_HOLD'];
  const sources: LeadSource[] = ['WALK_IN', 'WEBSITE', 'INSTAGRAM', 'FACEBOOK', 'GOOGLE', 'REFERRAL', 'COLLEGE_VISIT', 'OTHER'];
  const modes: PreferredMode[] = ['ONLINE', 'OFFLINE', 'HYBRID'];
  const currentStatuses: CurrentStatus[] = ['STUDENT', 'WORKING', 'JOB_SEEKER'];
  const scores: LeadScore[] = ['HOT', 'WARM', 'COLD'];
  const courseInterestGroups = [
    [courses[0].name], [courses[1].name], [courses[2].name], [courses[3].name], [courses[4].name],
    [courses[0].name, courses[2].name], [courses[3].name, courses[4].name], [courses[5].name], [courses[6].name], [courses[7].name],
  ];
  const counselors = [counselor1.id, counselor2.id];

  const enquiries: any[] = [];
  for (let i = 0; i < 40; i++) {
    const [name, phone] = enquiryNames[i];
    const status = statuses[i % statuses.length];
    const daysAgo = Math.floor(Math.random() * 90);
    const e = await prisma.enquiry.create({
      data: {
        name,
        phone,
        email: `${name.toLowerCase().replace(/ /g, '.')}@gmail.com`,
        city: ['Chennai', 'Coimbatore', 'Bangalore', 'Hyderabad', 'Pune', 'Mumbai'][i % 6],
        qualification: ['B.E. CSE', 'B.Sc. CS', 'BCA', 'B.Tech IT', 'MBA', 'B.Com'][i % 6],
        currentStatus: currentStatuses[i % 3],
        coursesInterested: courseInterestGroups[i % courseInterestGroups.length],
        preferredMode: modes[i % 3],
        preferredTiming: ['Morning', 'Evening', 'Weekend', 'Flexible'][i % 4],
        source: sources[i % sources.length],
        budget: [15000, 20000, 25000, 30000, 35000, 40000][i % 6],
        notes: `Enquiry ${i + 1} - interested in quick placement`,
        leadStatus: status,
        leadScore: scores[i % 3],
        assignedCounselorId: counselors[i % 2],
        lostReason: status === 'LOST' ? ['Fee too high', 'Joined competitor', 'Not interested anymore', 'Relocated'][i % 4] : null,
        createdAt: subDays(new Date(), daysAgo),
      },
    });
    enquiries.push(e);

    // Add interactions
    await prisma.interaction.create({
      data: { enquiryId: e.id, type: 'created', content: `Enquiry created from ${sources[i % sources.length]}`, actorId: counselors[i % 2], createdAt: subDays(new Date(), daysAgo) },
    });
  }
  console.log('✅ 40 enquiries created');

  // ─── FOLLOW-UPS ───────────────────────────────────────
  for (let i = 0; i < 20; i++) {
    const e = enquiries[i];
    const types = ['CALL', 'WHATSAPP', 'EMAIL', 'DEMO'];
    const outcomes = ['ANSWERED', 'INTERESTED', 'CALL_BACK_LATER', 'NOT_ANSWERED'];

    await prisma.followUp.create({
      data: {
        enquiryId: e.id,
        createdById: counselors[i % 2],
        scheduledAt: subDays(new Date(), Math.floor(Math.random() * 30)),
        type: types[i % 4] as any,
        notes: `Follow-up ${i + 1} notes`,
        outcome: outcomes[i % 4] as any,
        completedAt: i % 3 !== 0 ? subDays(new Date(), Math.floor(Math.random() * 15)) : null,
      },
    });
  }

  // Overdue follow-ups
  for (let i = 20; i < 30; i++) {
    await prisma.followUp.create({
      data: {
        enquiryId: enquiries[i].id,
        createdById: counselors[i % 2],
        scheduledAt: subDays(new Date(), Math.floor(Math.random() * 10) + 1),
        type: 'CALL',
        notes: 'Overdue follow-up',
        outcome: 'PENDING',
      },
    });
  }
  console.log('✅ Follow-ups created');

  // ─── STUDENTS ─────────────────────────────────────────
  const studentData = [
    { name: 'Rahul Verma', phone: '9800001001', email: 'rahul.v@gmail.com', batchIdx: 0 },
    { name: 'Sneha Patel', phone: '9800001002', email: 'sneha.p@gmail.com', batchIdx: 0 },
    { name: 'Kiran Nair', phone: '9800001003', email: 'kiran.n@gmail.com', batchIdx: 1 },
    { name: 'Divya Menon', phone: '9800001004', email: 'divya.m@gmail.com', batchIdx: 1 },
    { name: 'Arun Singh', phone: '9800001005', email: 'arun.s@gmail.com', batchIdx: 0 },
    { name: 'Pooja Reddy', phone: '9800001006', email: 'pooja.r@gmail.com', batchIdx: 2 },
    { name: 'Vikas Joshi', phone: '9800001007', email: 'vikas.j@gmail.com', batchIdx: 2 },
    { name: 'Anjali Gupta', phone: '9800001008', email: 'anjali.g@gmail.com', batchIdx: 1 },
    { name: 'Rohit Kumar', phone: '9800001009', email: 'rohit.k@gmail.com', batchIdx: 0 },
    { name: 'Nisha Sharma', phone: '9800001010', email: 'nisha.s@gmail.com', batchIdx: 2 },
    { name: 'Suresh Babu', phone: '9800001011', email: 'suresh.b@gmail.com', batchIdx: 1 },
    { name: 'Kavitha Raj', phone: '9800001012', email: 'kavitha.r@gmail.com', batchIdx: 0 },
    { name: 'Deepak Nair', phone: '9800001013', email: 'deepak.n@gmail.com', batchIdx: 2 },
    { name: 'Preethi KS', phone: '9800001014', email: 'preethi.k@gmail.com', batchIdx: 1 },
    { name: 'Sanjay Mehta', phone: '9800001015', email: 'sanjay.m@gmail.com', batchIdx: 0 },
  ];

  const batches = [batch1, batch2, batch3, batch4];
  const batchCourseMap = [courses[0], courses[3], courses[1], courses[4]];

  const students: any[] = [];
  for (let i = 0; i < studentData.length; i++) {
    const sd = studentData[i];
    const year = new Date().getFullYear();
    const studentCode = `NGN-${year}-${String(i + 1).padStart(4, '0')}`;
    const student = await prisma.student.create({
      data: {
        studentCode,
        name: sd.name,
        phone: sd.phone,
        whatsapp: sd.phone,
        email: sd.email,
        city: ['Chennai', 'Coimbatore', 'Bangalore', 'Hyderabad', 'Pune'][i % 5],
        qualification: ['B.E. CSE', 'B.Sc. CS', 'BCA', 'B.Tech IT', 'MBA'][i % 5],
        currentStatus: ['STUDENT', 'WORKING', 'JOB_SEEKER'][i % 3] as any,
        guardianName: `Parent of ${sd.name}`,
        guardianPhone: `98765${String(i).padStart(5, '0')}`,
        status: 'ACTIVE',
      },
    });

    const batchIdx = sd.batchIdx;
    const batch = batches[batchIdx];
    const course = batchCourseMap[batchIdx];
    const fee = Number(course.fee);
    const discount = i % 5 === 0 ? 2000 : 0;
    const netFee = fee - discount;

    const enrollment = await prisma.enrollment.create({
      data: {
        studentId: student.id,
        courseId: course.id,
        batchId: batch.id,
        counselorId: counselors[i % 2],
        joiningDate: subDays(new Date(), 60 + i),
        mode: 'OFFLINE',
        courseFee: fee,
        discount,
        discountReason: discount > 0 ? 'Early bird discount' : null,
        netFee,
        paymentPlan: 'INSTALLMENTS',
      },
    });

    // Create fee plan
    const feePlan = await prisma.feePlan.create({
      data: { studentId: student.id, enrollmentId: enrollment.id, totalAmount: netFee, paidAmount: 0, dueAmount: netFee },
    });

    // Create 3 installments
    const instAmt = Math.round(netFee / 3);
    for (let j = 0; j < 3; j++) {
      await prisma.installment.create({
        data: { feePlanId: feePlan.id, amount: j === 2 ? netFee - instAmt * 2 : instAmt, dueDate: addDays(enrollment.joiningDate, j * 30), status: j === 0 ? 'PAID' : j === 1 ? (i < 10 ? 'PAID' : 'PENDING') : 'PENDING' },
      });
    }

    // Record first payment
    const paidAmt = i < 10 ? instAmt * 2 : instAmt;
    const payment = await prisma.payment.create({
      data: { feePlanId: feePlan.id, amount: paidAmt, mode: ['CASH', 'UPI', 'CARD'][i % 3] as any, paidAt: subDays(new Date(), 50 + i), collectedById: accounts.id, reference: i % 2 === 0 ? `UPI${Date.now()}${i}` : undefined },
    });

    const seq = i + 1;
    await prisma.receipt.create({
      data: { receiptNumber: `NGN-RCP-${String(seq).padStart(5, '0')}`, paymentId: payment.id },
    });

    await prisma.feePlan.update({ where: { id: feePlan.id }, data: { paidAmount: paidAmt, dueAmount: netFee - paidAmt } });

    students.push(student);
  }

  // Update receipt sequence setting
  await prisma.setting.update({ where: { key: 'receipt_sequence' }, data: { value: String(studentData.length) } });

  console.log('✅ 15 students with enrollments, fee plans, and payments created');

  // ─── ATTENDANCE (2 weeks) ─────────────────────────────
  const attendanceBatches = [batch1, batch2, batch3];
  const batchEnrollments = await Promise.all(
    attendanceBatches.map((b) => prisma.enrollment.findMany({ where: { batchId: b.id } }))
  );

  for (let dayOffset = 13; dayOffset >= 0; dayOffset--) {
    const date = subDays(new Date(), dayOffset);
    const dayName = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()];

    for (let bi = 0; bi < attendanceBatches.length; bi++) {
      const batch = attendanceBatches[bi];
      const enrollments = batchEnrollments[bi];
      if (enrollments.length === 0) continue;

      // Check if batch has class on this day
      const hasCls = Array.isArray(batch.daysOfWeek) && (batch.daysOfWeek as string[]).includes(dayName);
      if (!hasCls) continue;

      const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());

      const existing = await prisma.attendanceSession.findUnique({ where: { batchId_date: { batchId: batch.id, date: dateOnly } } });
      if (existing) continue;

      const session = await prisma.attendanceSession.create({
        data: { batchId: batch.id, date: dateOnly, sessionType: 'CLASS', markedById: trainer1.id },
      });

      // Mark attendance for all students
      await prisma.attendance.createMany({
        data: enrollments.map((e, si) => ({
          sessionId: session.id,
          studentId: e.studentId,
          status: (si + dayOffset) % 7 === 0 ? 'ABSENT' : (si + dayOffset) % 7 === 1 ? 'LATE' : 'PRESENT',
          markedById: trainer1.id,
          markedAt: date,
        })),
        skipDuplicates: true,
      });
    }
  }

  console.log('✅ 2 weeks of attendance created');

  // ─── NOTIFICATIONS ─────────────────────────────────────
  await prisma.notification.createMany({
    data: [
      { userId: admin.id, type: 'NEW_ENQUIRY', title: 'New Website Enquiry', message: 'Rahul Verma submitted an enquiry for Full Stack Web Development', isRead: false },
      { userId: counselor1.id, type: 'FOLLOWUP_DUE', title: 'Follow-up Due', message: 'You have 3 follow-ups due today', isRead: false },
      { userId: counselor2.id, type: 'FOLLOWUP_DUE', title: 'Overdue Follow-ups', message: '5 follow-ups are overdue', isRead: false },
      { userId: trainer1.id, type: 'LOW_ATTENDANCE', title: 'Low Attendance Alert', message: 'Rohit Kumar has below 75% attendance in FSWDJAN25-WE', isRead: false },
      { userId: accounts.id, type: 'FEE_DUE', title: 'Fee Due Reminder', message: '3 students have fee installments due this week', isRead: false },
    ],
  });

  console.log('✅ Notifications created');

  console.log('\n🎉 Seeding complete! Default logins:');
  console.log('  Admin:     admin@ngn.com / Admin@123');
  console.log('  Counselor: priya@ngn.com / Priya@123');
  console.log('  Counselor: arjun@ngn.com / Arjun@123');
  console.log('  Trainer:   ravi@ngn.com / Ravi@123');
  console.log('  Trainer:   meena@ngn.com / Meena@123');
  console.log('  Accounts:  accounts@ngn.com / Accounts@123');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
