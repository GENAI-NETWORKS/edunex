import PDFDocument from 'pdfkit';
import { Response } from 'express';

export const generateReceiptPDF = (data: {
  receiptNumber: string;
  studentName: string;
  studentCode: string;
  courseName: string;
  amount: number;
  mode: string;
  reference?: string;
  paidAt: Date;
  companyName: string;
  companyAddress: string;
  companyPhone: string;
}, res?: Response): PDFKit.PDFDocument => {
  const doc = new PDFDocument({ size: 'A5', margin: 40 });

  if (res) {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="receipt-${data.receiptNumber}.pdf"`);
    doc.pipe(res);
  }

  // Header
  doc.fontSize(18).fillColor('#4f46e5').text(data.companyName, { align: 'center' });
  doc.fontSize(9).fillColor('#666').text(data.companyAddress, { align: 'center' });
  doc.text(`Phone: ${data.companyPhone}`, { align: 'center' });
  doc.moveDown(0.5);

  doc.moveTo(40, doc.y).lineTo(doc.page.width - 40, doc.y).strokeColor('#4f46e5').lineWidth(2).stroke();
  doc.moveDown(0.5);

  doc.fontSize(16).fillColor('#111').text('PAYMENT RECEIPT', { align: 'center' });
  doc.moveDown(0.5);

  // Receipt details
  const addRow = (label: string, value: string) => {
    doc.fontSize(10).fillColor('#555').text(label, { continued: true, width: 150 });
    doc.fillColor('#111').text(`: ${value}`);
  };

  addRow('Receipt No', data.receiptNumber);
  addRow('Date', data.paidAt.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }));
  addRow('Student Name', data.studentName);
  addRow('Student ID', data.studentCode);
  addRow('Course', data.courseName);
  addRow('Payment Mode', data.mode);
  if (data.reference) addRow('Reference', data.reference);

  doc.moveDown(0.5);
  doc.moveTo(40, doc.y).lineTo(doc.page.width - 40, doc.y).strokeColor('#e5e7eb').lineWidth(1).stroke();
  doc.moveDown(0.5);

  doc.fontSize(14).fillColor('#4f46e5')
    .text(`Amount Paid: ₹${data.amount.toLocaleString('en-IN')}`, { align: 'right' });

  doc.moveDown(1);
  doc.fontSize(9).fillColor('#999').text('This is a computer-generated receipt.', { align: 'center' });
  doc.text('Thank you for choosing Neural Gen-AI Networks!', { align: 'center' });

  doc.end();
  return doc;
};

export const generateAdmissionPDF = (data: {
  studentCode: string;
  name: string;
  phone: string;
  email?: string;
  city?: string;
  qualification?: string;
  guardianName?: string;
  guardianPhone?: string;
  address?: string;
  courseName: string;
  batchName: string;
  joiningDate: Date;
  mode: string;
  courseFee: number;
  discount: number;
  netFee: number;
  companyName: string;
  companyAddress: string;
  companyPhone: string;
}, res: Response): PDFKit.PDFDocument => {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="admission-${data.studentCode}.pdf"`);
  doc.pipe(res);

  doc.fontSize(20).fillColor('#4f46e5').text(data.companyName, { align: 'center' });
  doc.fontSize(9).fillColor('#666').text(data.companyAddress, { align: 'center' });
  doc.text(`Phone: ${data.companyPhone}`, { align: 'center' });
  doc.moveDown(0.5);
  doc.moveTo(50, doc.y).lineTo(doc.page.width - 50, doc.y).strokeColor('#4f46e5').lineWidth(2).stroke();
  doc.moveDown(0.8);

  doc.fontSize(15).fillColor('#111').text('ADMISSION & ENROLLMENT CONFIRMATION', { align: 'center' });
  doc.moveDown(1);

  const row = (label: string, val: string) => {
    doc.fontSize(10).fillColor('#555').text(label, { continued: true, width: 170 });
    doc.fillColor('#111').text(`: ${val || '-'}`);
    doc.moveDown(0.3);
  };

  doc.fontSize(12).fillColor('#4f46e5').text('Student Details');
  doc.moveDown(0.4);
  row('Student ID', data.studentCode);
  row('Full Name', data.name);
  row('Phone', data.phone);
  row('Email', data.email || '-');
  row('City', data.city || '-');
  row('Qualification', data.qualification || '-');
  row('Guardian', data.guardianName ? `${data.guardianName} (${data.guardianPhone || '-'})` : '-');
  row('Address', data.address || '-');

  doc.moveDown(0.8);
  doc.fontSize(12).fillColor('#4f46e5').text('Enrollment & Fee Details');
  doc.moveDown(0.4);
  row('Course', data.courseName);
  row('Batch', data.batchName);
  row('Mode', data.mode);
  row('Joining Date', data.joiningDate.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }));
  row('Course Fee', `₹${data.courseFee.toLocaleString('en-IN')}`);
  row('Discount', `₹${data.discount.toLocaleString('en-IN')}`);
  row('Net Payable Fee', `₹${data.netFee.toLocaleString('en-IN')}`);

  doc.moveDown(2);
  doc.fontSize(10).fillColor('#333').text('Student Signature                                                 Authorized Signatory', { align: 'center' });
  doc.moveDown(1.5);
  doc.fontSize(8).fillColor('#999').text('Welcome to Neural Gen-AI Networks! This is an official enrollment confirmation.', { align: 'center' });

  doc.end();
  return doc;
};
