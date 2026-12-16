import { prisma } from '../../config/prisma';
import { startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subMonths, format } from 'date-fns';

const now = () => new Date();

export const dashboardService = {
  async adminKpis() {
    const today = now();
    const [
      newEnquiriesToday, newEnquiriesWeek, newEnquiriesMonth,
      activeStudents, enrolledCount, totalEnquiries,
      todayAttendanceStats, feeSummary, overdueFollowUps,
    ] = await Promise.all([
      prisma.enquiry.count({ where: { deletedAt: null, createdAt: { gte: startOfDay(today), lte: endOfDay(today) } } }),
      prisma.enquiry.count({ where: { deletedAt: null, createdAt: { gte: startOfWeek(today), lte: endOfWeek(today) } } }),
      prisma.enquiry.count({ where: { deletedAt: null, createdAt: { gte: startOfMonth(today), lte: endOfMonth(today) } } }),
      prisma.student.count({ where: { deletedAt: null, status: 'ACTIVE' } }),
      prisma.enquiry.count({ where: { deletedAt: null, leadStatus: 'ENROLLED' } }),
      prisma.enquiry.count({ where: { deletedAt: null } }),
      prisma.attendance.groupBy({ by: ['status'], _count: { status: true }, where: { session: { date: { gte: startOfDay(today) } } } }),
      prisma.feePlan.aggregate({ _sum: { paidAmount: true, dueAmount: true }, where: { createdAt: { gte: startOfMonth(today) } } }),
      prisma.followUp.count({ where: { scheduledAt: { lt: startOfDay(today) }, outcome: 'PENDING' } }),
    ]);

    const totalAtt = todayAttendanceStats.reduce((s, r) => s + r._count.status, 0);
    const presentAtt = todayAttendanceStats.find((r) => r.status === 'PRESENT')?._count.status || 0;
    const attendancePct = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 0;

    return {
      enquiries: { today: newEnquiriesToday, week: newEnquiriesWeek, month: newEnquiriesMonth },
      conversionRate: totalEnquiries > 0 ? Math.round((enrolledCount / totalEnquiries) * 100) : 0,
      activeStudents,
      todayAttendance: attendancePct,
      feesCollectedThisMonth: Number(feeSummary._sum.paidAmount || 0),
      feesPendingTotal: Number(feeSummary._sum.dueAmount || 0),
      overdueFollowUps,
    };
  },

  async enquiryTrend(months = 6) {
    const data = [];
    for (let i = months - 1; i >= 0; i--) {
      const date = subMonths(now(), i);
      const start = startOfMonth(date);
      const end = endOfMonth(date);
      const count = await prisma.enquiry.count({ where: { deletedAt: null, createdAt: { gte: start, lte: end } } });
      data.push({ month: format(date, 'MMM yy'), count });
    }
    return data;
  },

  async leadFunnel() {
    const statuses = ['NEW', 'CONTACTED', 'INTERESTED', 'DEMO_SCHEDULED', 'DEMO_ATTENDED', 'NEGOTIATION', 'ENROLLED'];
    const counts = await prisma.enquiry.groupBy({ by: ['leadStatus'], _count: { leadStatus: true }, where: { deletedAt: null } });
    return statuses.map((s) => ({ status: s, count: counts.find((c) => c.leadStatus === s)?._count.leadStatus || 0 }));
  },

  async sourcePerformance() {
    return prisma.enquiry.groupBy({
      by: ['source'],
      _count: { source: true },
      where: { deletedAt: null },
      orderBy: { _count: { source: 'desc' } },
    });
  },

  async courseEnrollments() {
    const grouped = await prisma.enrollment.groupBy({
      by: ['courseId'],
      _count: { courseId: true },
      orderBy: { _count: { courseId: 'desc' } },
    });
    const courses = await prisma.course.findMany({ select: { id: true, name: true } });
    return grouped.map((g) => ({
      courseId: g.courseId,
      courseName: courses.find((c) => c.id === g.courseId)?.name || 'Unknown',
      count: g._count.courseId,
    }));
  },

  async monthlyRevenue(months = 6) {
    const data = [];
    for (let i = months - 1; i >= 0; i--) {
      const date = subMonths(now(), i);
      const start = startOfMonth(date);
      const end = endOfMonth(date);
      const result = await prisma.payment.aggregate({ _sum: { amount: true }, where: { paidAt: { gte: start, lte: end } } });
      data.push({ month: format(date, 'MMM yy'), revenue: Number(result._sum.amount || 0) });
    }
    return data;
  },

  async counselorPerformance() {
    const counselors = await prisma.user.findMany({ where: { role: 'COUNSELOR', isActive: true } });
    return Promise.all(counselors.map(async (c) => {
      const [leads, enrolled] = await Promise.all([
        prisma.enquiry.count({ where: { assignedCounselorId: c.id, deletedAt: null } }),
        prisma.enquiry.count({ where: { assignedCounselorId: c.id, deletedAt: null, leadStatus: 'ENROLLED' } }),
      ]);
      return { counselor: { id: c.id, name: c.name }, leads, enrolled, conversion: leads > 0 ? Math.round((enrolled / leads) * 100) : 0 };
    }));
  },
};
