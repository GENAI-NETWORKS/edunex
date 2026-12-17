import path from 'path';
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
}, res?: Response): PDFKit.PDFDocument => {
  const company = 'Neural Gen-AI Networks';
  const name = data.studentName.normalize().replace(/[^\p{L}\p{M}\p{N} -]/gu, '').trim().replace(/\s+/g, '_') || 'Student';
  const day = data.paidAt.toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata' }).replace(/\//g, '-');
  const filename = name.slice(0, 70) + '_' + day + '.pdf';
  const address = 'CC Road, Dinakaran Paper Office opp, Old Bus Stand Salem';
  const doc = new PDFDocument({
    size: 'A5', margin: 0, info: { Title: filename, Author: company },
  });
  const navy = '#122344', teal = '#08776F', muted = '#51647B', line = '#DDE5F0';
  const width = doc.page.width;
  const inner = width - 56;
  const logo = path.resolve(__dirname, '../../assets/ngn-logo.png');
  const date = data.paidAt.toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
  });
  const amount = data.amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const text = (value: string, x: number, y: number, w: number, size: number,
    color = navy, bold = false, align: 'left' | 'right' | 'center' = 'left') => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(color);
    while (doc.widthOfString(value) > w && size > 8) doc.fontSize(--size);
    doc.text(value, x, y, { width: w, align, lineBreak: false });
  };
  const rule = (y: number) => doc.moveTo(28, y).lineTo(width - 28, y).lineWidth(0.6).strokeColor(line).stroke();

  doc.rect(0, 0, width, 92).fill(navy);
  doc.rect(0, 92, width, 3).fill('#2AC6B6');
  doc.image(logo, 26, 18, { fit: [56, 56] });
  text(company, 94, 28, width - 114, 19, '#FFFFFF', true);
  text(address, 94, 55, width - 110, 9, '#DCE7F9');
  text('Payment receipt', 28, 122, 250, 22, navy, true);
  doc.roundedRect(width - 117, 120, 89, 22, 11).fill('#DEF6EF');
  doc.circle(width - 103, 131, 2.5).fill(teal);
  text('RECEIVED', width - 95, 127, 61, 8.5, teal, true);
  text('RECEIPT NO.', 28, 169, 160, 8, muted, true);
  text('PAYMENT DATE', width - 170, 169, 142, 8, muted, true, 'right');
  text(data.receiptNumber, 28, 184, 205, 12, navy, true);
  text(date, width - 170, 184, 142, 12, navy, true, 'right');
  rule(213);

  let y = 230;
  const row = (label: string, value: string) => {
    text(label, 28, y + 1, 102, 10, muted);
    const clean = value.replace(/\s+/g, ' ').trim();
    const opts = { width: inner - 110, lineGap: 2 };
    doc.font('Helvetica-Bold').fontSize(11).fillColor(navy);
    for (let size = 10; size >= 8 && doc.heightOfString(clean, opts) > 38; size--) doc.fontSize(size);
    const h = doc.heightOfString(clean, opts);
    doc.text(clean, 138, y, opts);
    y += Math.max(data.reference?.trim() ? 32 : 38, h + 13);
  };
  row('Student name', data.studentName);
  row('Student ID', data.studentCode);
  row('Course', data.courseName || '-');
  row('Payment method', data.mode.replace(/_/g, ' '));
  if (data.reference?.trim()) row('Reference', data.reference);
  y += 8;
  if (y > doc.page.height - 145) {
    doc.addPage();
    y = 36;
  }
  doc.roundedRect(28, y, inner, 62, 8).fill('#EAF7F6');
  text('Amount paid', 42, y + 25, 96, 12, teal, true);
  text('INR ' + amount, 140, y + 20, width - 182, 21, teal, true, 'right');
  y += 90;
  rule(y);
  text('Thank you for choosing Neural Gen-AI Networks.', 28, y + 16, inner, 10, navy, true, 'center');
  text('This is a computer-generated receipt.', 28, y + 34, inner, 9, muted, false, 'center');

  if (res) {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Cache-Control', 'private, no-store');
    res.attachment(filename);
    doc.pipe(res);
  }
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
