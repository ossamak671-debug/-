import type { BlockItem, SoftwareApp } from '../src/types.ts';

function dxfHeader(title: string): string {
  return [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$ACADVER',
    '1', 'AC1015',
    '9', '$INSUNITS',
    '70', '4',
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'ENTITIES',
    '999', `Miqyas Architecture Block: ${title}`,
  ].join('\n');
}

function dxfLine(x1: number, y1: number, x2: number, y2: number, layer = 'A-BLOCK'): string {
  return [
    '0', 'LINE',
    '8', layer,
    '10', x1.toFixed(2),
    '20', y1.toFixed(2),
    '30', '0.0',
    '11', x2.toFixed(2),
    '21', y2.toFixed(2),
    '31', '0.0',
  ].join('\n');
}

function dxfRect(x: number, y: number, w: number, h: number, layer = 'A-BLOCK'): string {
  return [
    dxfLine(x, y, x + w, y, layer),
    dxfLine(x + w, y, x + w, y + h, layer),
    dxfLine(x + w, y + h, x, y + h, layer),
    dxfLine(x, y + h, x, y, layer),
  ].join('\n');
}

function dxfCircle(cx: number, cy: number, r: number, layer = 'A-BLOCK'): string {
  return [
    '0', 'CIRCLE',
    '8', layer,
    '10', cx.toFixed(2),
    '20', cy.toFixed(2),
    '30', '0.0',
    '40', r.toFixed(2),
  ].join('\n');
}

function dxfFooter(): string {
  return ['0', 'ENDSEC', '0', 'EOF', ''].join('\n');
}

export function generateDxfBlock(block: BlockItem): string {
  const entities: string[] = [];

  switch (block.svgKind) {
    case 'sofa_set': {
      // L-shaped architectural sofa + coffee table in mm
      entities.push(dxfRect(0, 0, 2800, 950, 'A-FURN'));
      entities.push(dxfRect(0, 950, 950, 1450, 'A-FURN'));
      entities.push(dxfRect(150, 150, 2500, 180, 'A-FURN-DET'));
      entities.push(dxfRect(1200, 1300, 1100, 650, 'A-FURN'));
      entities.push(dxfCircle(1750, 1625, 160, 'A-FURN-DET'));
      break;
    }
    case 'spiral_stair': {
      const rOuter = 1200;
      const rInner = 180;
      entities.push(dxfCircle(0, 0, rOuter, 'A-STAIR'));
      entities.push(dxfCircle(0, 0, rInner, 'A-STAIR'));
      for (let i = 0; i < 16; i++) {
        const angle = (i * Math.PI * 2) / 16;
        entities.push(
          dxfLine(
            Math.cos(angle) * rInner,
            Math.sin(angle) * rInner,
            Math.cos(angle) * rOuter,
            Math.sin(angle) * rOuter,
            'A-STAIR'
          )
        );
      }
      break;
    }
    case 'palm_tree': {
      entities.push(dxfCircle(0, 0, 220, 'L-PLANT-TRUNK'));
      entities.push(dxfCircle(0, 0, 1850, 'L-PLANT-CANOPY'));
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        entities.push(dxfLine(0, 0, Math.cos(a) * 1750, Math.sin(a) * 1750, 'L-PLANT-FROND'));
      }
      break;
    }
    case 'car_plan': {
      // Standard sedan architectural plan 4650 x 1850 mm
      entities.push(dxfRect(0, 0, 4650, 1850, 'A-SITE-VEH'));
      entities.push(dxfRect(950, 140, 2350, 1570, 'A-SITE-VEH'));
      entities.push(dxfLine(1350, 140, 1350, 1710, 'A-SITE-VEH'));
      entities.push(dxfLine(2800, 140, 2800, 1710, 'A-SITE-VEH'));
      break;
    }
    case 'curtain_wall': {
      for (let i = 0; i <= 4; i++) {
        const x = i * 1200;
        entities.push(dxfRect(x, 0, 65, 160, 'A-GLAZ-MULLION'));
        if (i < 4) {
          entities.push(dxfLine(x + 65, 70, x + 1200, 70, 'A-GLAZ-GLASS'));
          entities.push(dxfLine(x + 65, 90, x + 1200, 90, 'A-GLAZ-GLASS'));
        }
      }
      break;
    }
    default: {
      // Precision studio drafting table / modular architectural grid unit
      entities.push(dxfRect(0, 0, 1800, 900, 'A-FURN'));
      entities.push(dxfRect(100, 100, 1600, 700, 'A-FURN-DET'));
      entities.push(dxfCircle(900, -420, 280, 'A-FURN-CHAIR'));
      entities.push(dxfLine(0, 0, 1800, 900, 'A-GRID'));
      break;
    }
  }

  return `${dxfHeader(block.titleEn)}\n${entities.join('\n')}\n${dxfFooter()}`;
}

export function generateObjBlock(block: BlockItem): string {
  // Generates a valid Wavefront 3D .OBJ mesh readable by SketchUp, Rhino, Blender, 3ds Max
  const lines = [
    `# Miqyas Architecture 3D Asset`,
    `# Title: ${block.titleEn}`,
    `# Software Target: ${block.software}`,
    `# Scale: ${block.scale}`,
    `o ${block.id.replace(/[^a-zA-Z0-9_]/g, '_')}`,
  ];

  if (block.svgKind === 'spiral_stair') {
    let vOffset = 1;
    const steps = 14;
    for (let i = 0; i < steps; i++) {
      const a0 = i * 0.35;
      const a1 = a0 + 0.33;
      const y0 = i * 0.18;
      const y1 = y0 + 0.05;
      const rIn = 0.25;
      const rOut = 1.25;
      lines.push(`v ${(Math.cos(a0) * rIn).toFixed(4)} ${y0.toFixed(4)} ${(Math.sin(a0) * rIn).toFixed(4)}`);
      lines.push(`v ${(Math.cos(a0) * rOut).toFixed(4)} ${y0.toFixed(4)} ${(Math.sin(a0) * rOut).toFixed(4)}`);
      lines.push(`v ${(Math.cos(a1) * rOut).toFixed(4)} ${y0.toFixed(4)} ${(Math.sin(a1) * rOut).toFixed(4)}`);
      lines.push(`v ${(Math.cos(a1) * rIn).toFixed(4)} ${y0.toFixed(4)} ${(Math.sin(a1) * rIn).toFixed(4)}`);
      lines.push(`v ${(Math.cos(a0) * rIn).toFixed(4)} ${y1.toFixed(4)} ${(Math.sin(a0) * rIn).toFixed(4)}`);
      lines.push(`v ${(Math.cos(a0) * rOut).toFixed(4)} ${y1.toFixed(4)} ${(Math.sin(a0) * rOut).toFixed(4)}`);
      lines.push(`v ${(Math.cos(a1) * rOut).toFixed(4)} ${y1.toFixed(4)} ${(Math.sin(a1) * rOut).toFixed(4)}`);
      lines.push(`v ${(Math.cos(a1) * rIn).toFixed(4)} ${y1.toFixed(4)} ${(Math.sin(a1) * rIn).toFixed(4)}`);
      lines.push(`f ${vOffset} ${vOffset + 1} ${vOffset + 2} ${vOffset + 3}`);
      lines.push(`f ${vOffset + 4} ${vOffset + 5} ${vOffset + 6} ${vOffset + 7}`);
      vOffset += 8;
    }
  } else {
    // Architectural modular pavilion / furniture massing box + cantilevered roof slab
    const addBox = (
      x0: number,
      y0: number,
      z0: number,
      x1: number,
      y1: number,
      z1: number,
      baseIdx: number
    ) => {
      lines.push(`v ${x0} ${y0} ${z0}`);
      lines.push(`v ${x1} ${y0} ${z0}`);
      lines.push(`v ${x1} ${y0} ${z1}`);
      lines.push(`v ${x0} ${y0} ${z1}`);
      lines.push(`v ${x0} ${y1} ${z0}`);
      lines.push(`v ${x1} ${y1} ${z0}`);
      lines.push(`v ${x1} ${y1} ${z1}`);
      lines.push(`v ${x0} ${y1} ${z1}`);
      lines.push(`f ${baseIdx} ${baseIdx + 1} ${baseIdx + 2} ${baseIdx + 3}`);
      lines.push(`f ${baseIdx + 4} ${baseIdx + 5} ${baseIdx + 6} ${baseIdx + 7}`);
      lines.push(`f ${baseIdx} ${baseIdx + 1} ${baseIdx + 5} ${baseIdx + 4}`);
      lines.push(`f ${baseIdx + 1} ${baseIdx + 2} ${baseIdx + 6} ${baseIdx + 5}`);
      lines.push(`f ${baseIdx + 2} ${baseIdx + 3} ${baseIdx + 7} ${baseIdx + 6}`);
      lines.push(`f ${baseIdx + 3} ${baseIdx} ${baseIdx + 4} ${baseIdx + 7}`);
    };
    addBox(-1.4, 0, -0.5, 1.4, 0.45, 0.5, 1);
    addBox(-1.4, 0.45, -0.5, 1.4, 0.9, -0.2, 9);
  }

  return lines.join('\n') + '\n';
}

export function generateSoftwareBundle(app: SoftwareApp): string {
  return [
    `# ============================================================`,
    `# Miqyas Architecture Studio — Direct Educational Setup Guide`,
    `# Software: ${app.name} (${app.version})`,
    `# Vendor: ${app.vendor}`,
    `# License: ${app.license}`,
    `# Official Educational Portal: ${app.officialUrl}`,
    `# ============================================================`,
    ``,
    `[SYSTEM REQUIREMENTS]`,
    `RAM:     ${app.requirements.ram}`,
    `GPU:     ${app.requirements.gpu}`,
    `Storage: ${app.requirements.storage}`,
    `OS:      ${app.os}`,
    ``,
    `[INCLUDED STUDIO CONFIGURATION CHECKLIST]`,
    ...app.highlights.map((h, idx) => `${idx + 1}. ${h}`),
    ``,
    `[QUICK INSTALLER COMMANDS — WINDOWS WINGET / OFFICIAL]`,
    `:: Verify educational account at ${app.officialUrl}`,
    `:: Recommended metric workspace units: Millimeters / Meters (1:100 Studio Standard)`,
    `:: Included CAD Layer Standard: A-WALL, A-DOOR, A-GLAZ, A-FURN, A-ANNO`,
    ``,
    `Generated by Miqyas Architecture Student Platform`,
  ].join('\n');
}

export function generatePdfDocument(title: string, category: string, summary: string): Buffer {
  const safeAscii = (s: string) =>
    s.replace(/[^\x20-\x7E]/g, ' ').replace(/[()\\]/g, '').trim() || 'Miqyas Architecture Guide';

  const line1 = `Miqyas Architecture Studio - Reference Document`;
  const line2 = `Title: ${safeAscii(title)}`;
  const line3 = `Category: ${safeAscii(category)}`;
  const line4 = `Notes: ${safeAscii(summary).slice(0, 88)}`;
  const line5 = `Standard CAD Layers: A-WALL | A-DOOR | A-GLAZ | A-FURN | A-ANNO`;
  const line6 = `Metric Scales: 1:20 Details | 1:50 Plans | 1:100 Sections | 1:200 Site`;

  const streamContent = [
    'BT',
    '/F1 16 Tf',
    '54 740 Td',
    `(${line1}) Tj`,
    '/F1 12 Tf',
    '0 -32 Td',
    `(${line2}) Tj`,
    '0 -22 Td',
    `(${line3}) Tj`,
    '0 -22 Td',
    `(${line4}) Tj`,
    '0 -30 Td',
    `(${line5}) Tj`,
    '0 -20 Td',
    `(${line6}) Tj`,
    'ET',
  ].join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}

