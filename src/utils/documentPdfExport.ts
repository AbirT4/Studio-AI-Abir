import { CVData, CvTemplateMode, ReadyDocPrintData } from '../types/studio';
import { exportImageToPdf, loadImageElement } from './imageProcessing';

const A4_W = 1588; // 210mm @ 192 DPI (razor-sharp vector/font canvas shaper)
const A4_H = 2246; // 297mm @ 192 DPI

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const normalized = (text || '').replace(/\r/g, '');
  if (!normalized.trim()) return [];
  const paragraphs = normalized.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawSectionHeading(
  ctx: CanvasRenderingContext2D,
  title: string,
  x: number,
  y: number,
  width: number
): number {
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(x, y, width, 40);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(x, y + 39, width, 2);
  ctx.fillStyle = '#0F4C81';
  ctx.font = '700 22px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif';
  ctx.fillText(title.toUpperCase(), x + 12, y + 27);
  return y + 58;
}

export async function exportCvDataToA4Pdf(
  cv: CVData,
  template: CvTemplateMode = 'job_cv'
): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const canvas = document.createElement('canvas');
  canvas.width = A4_W;
  canvas.height = A4_H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, A4_W, A4_H);

  const margin = 104;
  const contentW = A4_W - margin * 2;
  let y = 96;

  // Header photo box (right)
  const photoW = 205;
  const photoH = 250;
  const photoX = A4_W - margin - photoW;
  const photoY = y;

  // Title + identity on left
  ctx.fillStyle = '#0F4C81';
  ctx.font = '700 19px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif';
  ctx.fillText(
    template === 'biodata' ? 'MARRIAGE BIODATA' : 'CURRICULUM VITAE',
    margin,
    y + 20
  );

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 44px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif';
  ctx.fillText(
    (cv.fullName || 'YOUR FULL NAME').trim(),
    margin,
    y + 72,
    contentW - photoW - 36
  );

  let headerTextY = y + 114;
  if (template === 'biodata' && cv.occupation) {
    ctx.fillStyle = '#334155';
    ctx.font = '600 23px "DM Sans", "Noto Sans Bengali", sans-serif';
    ctx.fillText(cv.occupation, margin, headerTextY, contentW - photoW - 36);
    headerTextY += 34;
  }

  ctx.fillStyle = '#475569';
  ctx.font = '400 22px "DM Sans", "Noto Sans Bengali", sans-serif';
  const addrLines = wrapCanvasText(
    ctx,
    cv.presentAddress || 'Present Address',
    contentW - photoW - 36
  ).slice(0, 2);
  for (const line of addrLines) {
    ctx.fillText(line, margin, headerTextY);
    headerTextY += 30;
  }

  ctx.fillStyle = '#1e293b';
  ctx.font = '500 21px "JetBrains Mono", "Noto Sans Bengali", monospace';
  ctx.fillText(
    `Mobile: ${cv.phone || '+880 1XXX-XXXXXX'}${cv.email ? `   Email: ${cv.email}` : ''}`,
    margin,
    headerTextY + 12,
    contentW - photoW - 36
  );

  // Draw Passport Photo
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(photoX, photoY, photoW, photoH);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.strokeRect(photoX, photoY, photoW, photoH);

  if (cv.photoUrl) {
    try {
      const img = await loadImageElement(cv.photoUrl);
      const scale = Math.max(photoW / (img.naturalWidth || 1), photoH / (img.naturalHeight || 1));
      const dw = (img.naturalWidth || photoW) * scale;
      const dh = (img.naturalHeight || photoH) * scale;
      ctx.save();
      ctx.beginPath();
      ctx.rect(photoX + 1, photoY + 1, photoW - 2, photoH - 2);
      ctx.clip();
      ctx.drawImage(img, photoX + (photoW - dw) / 2, photoY + (photoH - dh) / 2, dw, dh);
      ctx.restore();
    } catch {
      // keep blank bordered photo box on CORS/decode failure
    }
  } else {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 18px "DM Sans", sans-serif';
    ctx.fillText('Passport Photo', photoX + 38, photoY + photoH / 2);
  }

  y = Math.max(photoY + photoH, headerTextY + 26) + 26;
  ctx.fillStyle = '#0F4C81';
  ctx.fillRect(margin, y, contentW, 4);
  y += 32;

  // Career Objective (for job_cv)
  if (template === 'job_cv' && cv.careerObjective) {
    y = drawSectionHeading(ctx, 'Career Objective', margin, y, contentW);
    ctx.fillStyle = '#1e293b';
    ctx.font = '400 22px "DM Sans", "Noto Sans Bengali", sans-serif';
    for (const line of wrapCanvasText(ctx, cv.careerObjective, contentW)) {
      ctx.fillText(line, margin, y);
      y += 32;
    }
    y += 18;
  }

  // Personal / Family Info Grid (Biodata places this near top)
  const drawPersonalGrid = () => {
    y = drawSectionHeading(
      ctx,
      template === 'biodata' ? 'Personal & Family Details' : 'Personal Information',
      margin,
      y,
      contentW
    );
    const pairs: Array<[string, string]> =
      template === 'biodata'
        ? [
            ['Date of Birth:', cv.dob || '—'],
            ['Height:', cv.height || "5' 7\""],
            ['Occupation:', cv.occupation || 'Service / Business'],
            ['Blood Group:', cv.bloodGroup || '—'],
            ['Religion:', cv.religion || '—'],
            ['Marital Status:', cv.maritalStatus || 'Unmarried'],
            ["Father's Name:", cv.fatherName || '—'],
            ["Mother's Name:", cv.motherName || '—'],
            ['Nationality:', cv.nationality || 'Bangladeshi'],
            ['NID / Birth Reg:', cv.nidNo || '—'],
          ]
        : [
            ["Father's Name:", cv.fatherName || '—'],
            ["Mother's Name:", cv.motherName || '—'],
            ['Date of Birth:', cv.dob || '—'],
            ['National ID No:', cv.nidNo || '—'],
            ['Religion:', cv.religion || '—'],
            ['Marital Status:', cv.maritalStatus || '—'],
            ['Nationality:', cv.nationality || 'Bangladeshi'],
            ['Blood Group:', cv.bloodGroup || '—'],
          ];

    const colW = contentW / 2 - 12;
    for (let i = 0; i < pairs.length; i += 2) {
      const [k1, v1] = pairs[i];
      const right = pairs[i + 1];
      ctx.font = '600 21px "DM Sans", "Noto Sans Bengali", sans-serif';
      ctx.fillStyle = '#334155';
      ctx.fillText(k1, margin, y);
      const w1 = ctx.measureText(k1 + ' ').width;
      ctx.font = '400 21px "DM Sans", "Noto Sans Bengali", sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(v1, margin + w1, y, colW - w1);

      if (right) {
        const [k2, v2] = right;
        const rx = margin + colW + 24;
        ctx.font = '600 21px "DM Sans", "Noto Sans Bengali", sans-serif';
        ctx.fillStyle = '#334155';
        ctx.fillText(k2, rx, y);
        const w2 = ctx.measureText(k2 + ' ').width;
        ctx.font = '400 21px "DM Sans", "Noto Sans Bengali", sans-serif';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(v2, rx + w2, y, colW - w2);
      }
      y += 34;
    }

    if (template === 'job_cv') {
      ctx.font = '600 21px "DM Sans", "Noto Sans Bengali", sans-serif';
      ctx.fillStyle = '#334155';
      const lbl = 'Permanent Address: ';
      ctx.fillText(lbl, margin, y);
      const lw = ctx.measureText(lbl).width;
      ctx.font = '400 21px "DM Sans", "Noto Sans Bengali", sans-serif';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(cv.permanentAddress || '—', margin + lw, y, contentW - lw);
      y += 34;
    }
    y += 14;
  };

  if (template === 'biodata') {
    drawPersonalGrid();
  }

  // Educational Qualifications Table
  y = drawSectionHeading(ctx, 'Educational Qualifications', margin, y, contentW);
  const colWidths = [240, 290, 500, 140, contentW - (240 + 290 + 500 + 140)];
  const headers = ['Exam / Degree', 'Group / Subject', 'Board / University', 'Year', 'Result'];
  const rowH = 44;

  // Header row
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(margin, y, contentW, rowH);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(margin, y, contentW, rowH);

  let cx = margin;
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 20px "DM Sans", "Noto Sans Bengali", sans-serif';
  headers.forEach((hText, idx) => {
    ctx.fillText(hText, cx + 10, y + 29, colWidths[idx] - 20);
    if (idx > 0) {
      ctx.beginPath();
      ctx.moveTo(cx, y);
      ctx.lineTo(cx, y + rowH);
      ctx.stroke();
    }
    cx += colWidths[idx];
  });
  y += rowH;

  for (const row of cv.educations) {
    if (y + rowH > A4_H - 220) break;
    ctx.strokeStyle = '#cbd5e1';
    ctx.strokeRect(margin, y, contentW, rowH);
    const cells = [row.exam, row.group, row.board, row.year, row.gpa];
    let cellX = margin;
    cells.forEach((val, idx) => {
      ctx.fillStyle = '#0f172a';
      ctx.font =
        idx === 0
          ? '600 20px "DM Sans", "Noto Sans Bengali", sans-serif'
          : idx >= 3
          ? '500 20px "JetBrains Mono", monospace'
          : '400 20px "DM Sans", "Noto Sans Bengali", sans-serif';
      ctx.fillText(val || '—', cellX + 10, y + 29, colWidths[idx] - 20);
      if (idx > 0) {
        ctx.beginPath();
        ctx.moveTo(cellX, y);
        ctx.lineTo(cellX, y + rowH);
        ctx.stroke();
      }
      cellX += colWidths[idx];
    });
    y += rowH;
  }
  y += 28;

  // Experience & Skills
  if (cv.experience || cv.computerSkills || cv.languages) {
    y = drawSectionHeading(
      ctx,
      template === 'biodata' ? 'Career & Personal Note' : 'Skills & Experience',
      margin,
      y,
      contentW
    );
    const entries: Array<[string, string]> = [];
    if (cv.experience) entries.push(['Work Experience:', cv.experience]);
    if (cv.computerSkills) entries.push(['Computer Literacy:', cv.computerSkills]);
    if (cv.languages) entries.push(['Languages:', cv.languages]);
    if (template === 'biodata' && cv.careerObjective) {
      entries.push(['About Candidate:', cv.careerObjective]);
    }
    for (const [label, body] of entries) {
      ctx.font = '400 21px "DM Sans", "Noto Sans Bengali", sans-serif';
      const wrapped = wrapCanvasText(ctx, `${label} ${body}`, contentW);
      wrapped.forEach((line, i) => {
        if (i === 0) {
          ctx.font = '700 21px "DM Sans", "Noto Sans Bengali", sans-serif';
          ctx.fillStyle = '#0f172a';
          ctx.fillText(label + ' ', margin, y);
          const wLbl = ctx.measureText(label + ' ').width;
          ctx.font = '400 21px "DM Sans", "Noto Sans Bengali", sans-serif';
          ctx.fillText(line.slice(label.length).trim(), margin + wLbl, y, contentW - wLbl);
        } else {
          ctx.font = '400 21px "DM Sans", "Noto Sans Bengali", sans-serif';
          ctx.fillText(line, margin, y);
        }
        y += 31;
      });
      y += 6;
    }
    y += 16;
  }

  if (template === 'job_cv') {
    drawPersonalGrid();
  } else {
    y = drawSectionHeading(ctx, 'Address & Contact', margin, y, contentW);
    ctx.font = '400 21px "DM Sans", "Noto Sans Bengali", sans-serif';
    ctx.fillStyle = '#0f172a';
    ctx.fillText(`Present Address: ${cv.presentAddress || '—'}`, margin, y, contentW);
    y += 32;
    ctx.fillText(`Permanent Address: ${cv.permanentAddress || '—'}`, margin, y, contentW);
    y += 32;
    ctx.fillText(`Phone / WhatsApp: ${cv.phone || '—'}`, margin, y, contentW);
    y += 40;
  }

  // Footer Declaration & Signature
  const sigY = Math.max(y + 42, A4_H - 185);
  if (template === 'job_cv') {
    ctx.fillStyle = '#475569';
    ctx.font = '400 19px "DM Sans", "Noto Sans Bengali", sans-serif';
    ctx.fillText(
      'I hereby declare that all information stated above is true and accurate to the best of my knowledge.',
      margin,
      sigY - 68,
      contentW
    );
  }
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(margin, sigY);
  ctx.lineTo(margin + 240, sigY);
  ctx.moveTo(A4_W - margin - 340, sigY);
  ctx.lineTo(A4_W - margin, sigY);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '600 20px "DM Sans", "Noto Sans Bengali", sans-serif';
  ctx.fillText('Date', margin + 95, sigY + 28);
  ctx.fillText(
    `Signature (${(cv.fullName || 'Applicant').slice(0, 26)})`,
    A4_W - margin - 325,
    sigY + 28
  );

  const safeSlug = (cv.fullName || 'cv').toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'cv';
  const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
  await exportImageToPdf(dataUrl, 'A4', `abirstudioai-${safeSlug}-${template}.pdf`);
}

export async function exportReadyDocToA4Pdf(doc: ReadyDocPrintData): Promise<void> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const canvas = document.createElement('canvas');
  canvas.width = A4_W;
  canvas.height = A4_H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, A4_W, A4_H);

  const margin = 128; // ~17mm crisp print margin
  const contentW = A4_W - margin * 2;
  const mmToPx = A4_H / 297;
  let y = Math.round((doc.stampPaperTopGapMm || 0) * mmToPx) + 120;

  // Optional Formal Heading Banner
  if (doc.headerBanner) {
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 32px "Noto Sans Bengali", "Hind Siliguri", "Plus Jakarta Sans", sans-serif';
    const titleW = ctx.measureText(doc.headerBanner).width;
    ctx.fillText(
      doc.headerBanner,
      Math.max(margin, (A4_W - titleW) / 2),
      y,
      contentW
    );
    y += 22;
    ctx.fillStyle = '#334155';
    ctx.fillRect(margin + 140, y, contentW - 280, 2.5);
    y += 52;
  }

  // Date row (top right or inline)
  if (doc.dateText) {
    ctx.fillStyle = '#334155';
    ctx.font = '500 24px "Noto Sans Bengali", "DM Sans", sans-serif';
    const dw = ctx.measureText(doc.dateText).width;
    ctx.fillText(doc.dateText, A4_W - margin - Math.min(dw, contentW), y);
    y += 46;
  }

  // Recipient block
  if (doc.recipientBlock) {
    ctx.fillStyle = '#0f172a';
    ctx.font = '400 25px "Noto Sans Bengali", "DM Sans", sans-serif';
    const lines = wrapCanvasText(ctx, doc.recipientBlock, contentW);
    for (const line of lines) {
      ctx.fillText(line, margin, y);
      y += 38;
    }
    y += 22;
  }

  // Subject
  if (doc.subject) {
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 26px "Noto Sans Bengali", "DM Sans", sans-serif';
    const subLines = wrapCanvasText(ctx, doc.subject, contentW);
    for (const line of subLines) {
      ctx.fillText(line, margin, y);
      y += 40;
    }
    y += 22;
  }

  // Body paragraphs
  ctx.fillStyle = '#0f172a';
  ctx.font = '400 25px "Noto Sans Bengali", "DM Sans", sans-serif';
  for (const para of doc.bodyParagraphs) {
    const lines = wrapCanvasText(ctx, para, contentW);
    for (const line of lines) {
      if (y > A4_H - 220) break;
      ctx.fillText(line, margin, y);
      y += 40;
    }
    y += 20;
  }

  // Signature Footer
  const sigY = Math.min(A4_H - 130, Math.max(y + 110, A4_H - 260));
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;

  if (doc.signatureLeftLabel) {
    ctx.beginPath();
    ctx.moveTo(margin, sigY);
    ctx.lineTo(margin + 320, sigY);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = '600 23px "Noto Sans Bengali", "DM Sans", sans-serif';
    const leftLines = wrapCanvasText(ctx, doc.signatureLeftLabel, 340);
    leftLines.forEach((l, i) => ctx.fillText(l, margin, sigY + 34 + i * 32));
  }

  const rightX = A4_W - margin - 380;
  ctx.beginPath();
  ctx.moveTo(rightX, sigY);
  ctx.lineTo(A4_W - margin, sigY);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.font = '600 23px "Noto Sans Bengali", "DM Sans", sans-serif';
  const rightLines = wrapCanvasText(ctx, doc.signatureRightLabel, 380);
  rightLines.forEach((l, i) => ctx.fillText(l, rightX, sigY + 34 + i * 32));

  const safeName = (doc.templateId || 'document').toLowerCase().replace(/[^a-z0-9_-]+/g, '-');
  const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
  await exportImageToPdf(dataUrl, 'A4', `abirstudioai-${safeName}.pdf`);
}
