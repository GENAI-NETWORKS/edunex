import swaggerUi from 'swagger-ui-express';
import { Express } from 'express';

const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'NGN Campus CRM API',
    version: '1.0.0',
    description: 'REST API for Neural Gen-AI Networks Campus CRM (Enquiries, Follow-ups, Students, Courses, Batches, Attendance, Fees, Reports)',
  },
  servers: [{ url: '/api', description: 'API Base' }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': { get: { summary: 'Health check', security: [], responses: { '200': { description: 'OK' } } } },
    '/auth/login': { post: { summary: 'Login with email & password', security: [], responses: { '200': { description: 'JWT tokens & user' } } } },
    '/auth/refresh': { post: { summary: 'Rotate refresh token', security: [], responses: { '200': { description: 'New token pair' } } } },
    '/auth/me': { get: { summary: 'Get current user profile', responses: { '200': { description: 'User info' } } } },
    '/courses': { get: { summary: 'List courses' }, post: { summary: 'Create course (Admin)' } },
    '/courses/public': { get: { summary: 'Public active courses list', security: [] } },
    '/batches': { get: { summary: 'List batches' }, post: { summary: 'Create batch (Admin)' } },
    '/enquiries': { get: { summary: 'List enquiries (paginated)' }, post: { summary: 'Create enquiry' } },
    '/enquiries/public': { post: { summary: 'Public website enquiry submission', security: [] } },
    '/enquiries/kanban': { get: { summary: 'Kanban board grouped by status' } },
    '/enquiries/{id}/status': { patch: { summary: 'Update enquiry pipeline status' } },
    '/followups/today': { get: { summary: "Today's follow-ups" } },
    '/followups/overdue': { get: { summary: 'Overdue follow-ups' } },
    '/followups/{id}/complete': { patch: { summary: 'Complete follow-up & schedule next' } },
    '/students': { get: { summary: 'List students' }, post: { summary: 'Create student' } },
    '/students/from-enquiry/{enquiryId}': { post: { summary: 'Convert enquiry to student' } },
    '/students/{id}/admission-pdf': { get: { summary: 'Download admission confirmation PDF' } },
    '/attendance/sessions': { get: { summary: 'List attendance sessions' }, post: { summary: 'Start attendance session' } },
    '/attendance/sessions/{sessionId}/mark': { post: { summary: 'Mark student attendance' } },
    '/attendance/batch/{batchId}/register': { get: { summary: 'Monthly attendance register' } },
    '/attendance/qr/{token}': { post: { summary: 'Public QR student self check-in', security: [] } },
    '/fees/plans': { get: { summary: 'List fee plans' } },
    '/fees/dues': { get: { summary: 'List pending/overdue dues' } },
    '/fees/plans/{planId}/payments': { post: { summary: 'Record fee payment' } },
    '/fees/payments/{paymentId}/receipt': { get: { summary: 'Download PDF receipt' } },
    '/dashboard/kpis': { get: { summary: 'Admin dashboard KPIs' } },
    '/reports/enquiry': { get: { summary: 'Enquiry report (JSON/CSV)' } },
    '/reports/fees': { get: { summary: 'Fee collection report (JSON/CSV)' } },
    '/reports/audit': { get: { summary: 'Audit log (Admin)' } },
  },
};

export const setupSwagger = (app: Express) => {
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
};
