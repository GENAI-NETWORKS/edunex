import { Router } from 'express';
import { dashboardController } from './dashboard.controller';
import { authenticate } from '../../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/admin', dashboardController.admin);
router.get('/counselor', dashboardController.counselor);
router.get('/trainer', dashboardController.trainer);
router.get('/kpis', dashboardController.kpis);
router.get('/charts/enquiry-trend', dashboardController.enquiryTrend);
router.get('/charts/lead-funnel', dashboardController.leadFunnel);
router.get('/charts/source-performance', dashboardController.sourcePerformance);
router.get('/charts/course-enrollments', dashboardController.courseEnrollments);
router.get('/charts/monthly-revenue', dashboardController.monthlyRevenue);
router.get('/charts/counselor-performance', dashboardController.counselorPerformance);

export default router;
