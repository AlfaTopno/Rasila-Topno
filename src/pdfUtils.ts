import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { DailyEntry, AppSettings } from './db';
import { formatDate, formatCurrency, calculateEntryAmount } from './utils';
import { format } from 'date-fns';

export const generateDailyPDF = async (date: string, shift: string, entries: DailyEntry[], settings: AppSettings) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  
  // Helper for centered text
  const centerText = (text: string, y: number, size = 10, color = [0, 0, 0], fontStyle = 'normal') => {
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    doc.setFont('helvetica', fontStyle);
    doc.text(text, pageWidth / 2, y, { align: 'center' });
  };

  // Header
  centerText(settings.pumpName || 'Petrol Pump Daily Record', 20, 22, [46, 125, 50], 'bold');
  centerText(settings.printHeaderText || 'DAILY SALES REPORT', 28, 10, [100, 100, 100]);
  
  doc.setDrawColor(200);
  doc.line(20, 35, pageWidth - 20, 35);

  // Basic Info
  doc.setFontSize(11);
  doc.setTextColor(0);
  doc.setFont('helvetica', 'bold');
  doc.text(`Date: ${formatDate(date)}`, 20, 45);
  doc.text(`Shift: ${shift}`, pageWidth - 20, 45, { align: 'right' });
  
  doc.setFont('helvetica', 'normal');
  doc.text(`Staff: ${entries[0]?.staffName || 'N/A'}`, 20, 52);
  doc.text(`Owner: ${settings.ownerName || 'N/A'}`, pageWidth - 20, 52, { align: 'right' });
  
  let currentY = 60;

  // Fuel Details Section
  doc.setFont('helvetica', 'bold');
  doc.text('FUEL DETAILS', 20, currentY);
  currentY += 5;

  const fuelTableData = entries.map(entry => [
    entry.fuelType === 'Petrol' ? 'Normal Petrol' : entry.fuelType,
    entry.startingReading.toFixed(2),
    entry.closingReading.toFixed(2),
    entry.litersSold.toFixed(2),
    `₹${entry.rate.toFixed(2)}`,
    formatCurrency(calculateEntryAmount(entry, settings))
  ]);

  (doc as any).autoTable({
    startY: currentY,
    head: [['Fuel Type', 'Opening Reading', 'Closing Reading', 'Liters Sold', 'Rate', 'Amount']],
    body: fuelTableData,
    theme: 'grid',
    headStyles: { fillColor: [46, 125, 50], textColor: 255 },
    styles: { fontSize: 9, cellPadding: 3 },
    margin: { left: 20, right: 20 }
  });

  currentY = (doc as any).lastAutoTable.finalY + 15;

  // Payment Details Section
  if (currentY > pageHeight - 60) { doc.addPage(); currentY = 20; }
  
  doc.setFont('helvetica', 'bold');
  doc.text('PAYMENT DETAILS', 20, currentY);
  currentY += 8;

  const totals = entries.reduce((acc, curr) => {
    const amount = calculateEntryAmount(curr, settings);
    acc.cash += curr.cashPayment;
    acc.upi += curr.upiPayment;
    acc.online += curr.onlinePayment;
    acc.card += curr.cardPayment;
    acc.credit += curr.creditPayment;
    acc.sales += amount;
    acc.deposit += curr.totalPayment;
    return acc;
  }, { cash: 0, upi: 0, online: 0, card: 0, credit: 0, sales: 0, deposit: 0 });

  const paymentRows = [
    ['Cash Deposit', formatCurrency(totals.cash)],
    ['UPI Deposit', formatCurrency(totals.upi)],
    ['Online Deposit', formatCurrency(totals.online)],
    ['Card Deposit', formatCurrency(totals.card)],
    ['Credit', formatCurrency(totals.credit)]
  ];

  (doc as any).autoTable({
    startY: currentY,
    body: paymentRows,
    theme: 'plain',
    styles: { fontSize: 10, cellPadding: 2 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 100 }, 1: { halign: 'right' } },
    margin: { left: 25, right: 25 }
  });

  currentY = (doc as any).lastAutoTable.finalY + 10;

  // Final Comparison Section
  if (currentY > pageHeight - 60) { doc.addPage(); currentY = 20; }

  doc.setDrawColor(46, 125, 50);
  doc.setLineWidth(0.5);
  doc.rect(20, currentY, pageWidth - 40, 45);
  
  currentY += 10;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text('Total Sales Amount:', 25, currentY);
  doc.text(formatCurrency(totals.sales), pageWidth - 25, currentY, { align: 'right' });

  currentY += 8;
  doc.text('Total Deposit Amount:', 25, currentY);
  doc.text(formatCurrency(totals.deposit), pageWidth - 25, currentY, { align: 'right' });

  currentY += 10;
  const diff = totals.deposit - totals.sales;
  const status = diff > 0 ? 'PLUS' : (diff < 0 ? 'MINUS' : 'MATCHED');
  
  doc.text('Difference Amount:', 25, currentY);
  doc.text(`${diff > 0 ? '+' : ''}${formatCurrency(diff)}`, pageWidth - 25, currentY, { align: 'right' });

  currentY += 10;
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  if (diff < 0) doc.setTextColor(225, 29, 72);
  else if (diff > 0) doc.setTextColor(5, 150, 105);
  else doc.setTextColor(37, 99, 235);

  doc.text(`FINAL STATUS: ${status}`, 25, currentY);
  doc.text(`${diff > 0 ? '+' : ''}${formatCurrency(diff)}`, pageWidth - 25, currentY, { align: 'right' });

  // Footer
  doc.setTextColor(150);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'italic');
  const footerText = `Generated on ${format(new Date(), 'dd-MM-yyyy HH:mm:ss')} | Generated from Petrol Pump Daily Record`;
  doc.text(footerText, pageWidth / 2, pageHeight - 10, { align: 'center' });

  // Signature
  doc.setTextColor(0);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('---------------------------', pageWidth - 60, pageHeight - 30);
  doc.text(settings.signatureName || 'Authorized Signatory', pageWidth - 60, pageHeight - 25);

  const fileName = `daily-record-${date}.pdf`;

  try {
    // Standard jsPDF save method is the most reliable for browser downloads
    doc.save(fileName);
    return true;
  } catch (err) {
    console.error('PDF generation or download failed:', err);
    throw err;
  }
};

export const generateReportPDF = async (dateRange: { start: string; end: string }, entries: DailyEntry[], settings: AppSettings, stats: any) => {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  
  const centerText = (text: string, y: number, size = 10, color = [0, 0, 0], fontStyle = 'normal') => {
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
    doc.setFont('helvetica', fontStyle);
    doc.text(text, pageWidth / 2, y, { align: 'center' });
  };

  // Header
  centerText(settings.pumpName || 'Petrol Pump Daily Record', 20, 22, [46, 125, 50], 'bold');
  centerText('CONSOLIDATED SALES REPORT', 28, 12, [100, 100, 100], 'bold');
  centerText(`${formatDate(dateRange.start)} to ${formatDate(dateRange.end)}`, 35, 10, [120, 120, 120]);
  
  doc.setDrawColor(200);
  doc.line(20, 40, pageWidth - 20, 40);

  let currentY = 50;

  // Summary Section
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0);
  doc.text('EXECUTIVE SUMMARY', 20, currentY);
  currentY += 8;

  const summaryData = [
    ['Total Sales Amount', formatCurrency(stats.totalSales)],
    ['Total Received Payment', formatCurrency(stats.totalReceived)],
    ['Net Difference', formatCurrency(stats.totalReceived - stats.totalSales)]
  ];

  (doc as any).autoTable({
    startY: currentY,
    body: summaryData,
    theme: 'plain',
    styles: { fontSize: 11, cellPadding: 2 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 100 }, 1: { halign: 'right' } },
    margin: { left: 25, right: 25 }
  });

  currentY = (doc as any).lastAutoTable.finalY + 15;

  // Fuel Breakdown
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('FUEL BREAKDOWN', 20, currentY);
  currentY += 5;

  const fuelData = [
    ['Petrol', `${stats.petrolLiters.toFixed(2)} L`, formatCurrency(stats.petrolAmount)],
    ['Diesel', `${stats.dieselLiters.toFixed(2)} L`, formatCurrency(stats.dieselAmount)],
    ['Power Petrol', `${stats.powerLiters.toFixed(2)} L`, formatCurrency(stats.powerAmount)]
  ];

  (doc as any).autoTable({
    startY: currentY,
    head: [['Fuel Type', 'Total Liters', 'Total Amount']],
    body: fuelData,
    theme: 'grid',
    headStyles: { fillColor: [46, 125, 50] },
    margin: { left: 20, right: 20 }
  });

  currentY = (doc as any).lastAutoTable.finalY + 15;

  // Collection Breakdown
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('COLLECTION BREAKDOWN', 20, currentY);
  currentY += 5;

  const collectionData = [
    ['Cash', formatCurrency(stats.cash)],
    ['UPI', formatCurrency(stats.upi)],
    ['Online', formatCurrency(stats.online)],
    ['Card', formatCurrency(stats.card)],
    ['Credit', formatCurrency(stats.credit)]
  ];

  (doc as any).autoTable({
    startY: currentY,
    head: [['Payment Mode', 'Total Amount']],
    body: collectionData,
    theme: 'grid',
    headStyles: { fillColor: [37, 99, 235] },
    margin: { left: 20, right: 20 }
  });

  // Footer
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`Page ${i} of ${pageCount} | Generated on ${format(new Date(), 'dd-MM-yyyy HH:mm')}`, pageWidth / 2, doc.internal.pageSize.getHeight() - 10, { align: 'center' });
  }

  const fileName = `report-${dateRange.start}-to-${dateRange.end}.pdf`;
  doc.save(fileName);
  return true;
};
