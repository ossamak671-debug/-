import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_BLOCKS, INITIAL_SOFTWARE } from './server/seedData.ts';
import {
  generateDxfBlock,
  generateObjBlock,
  generatePdfDocument,
  generateSoftwareBundle,
} from './server/cadGenerator.ts';
import type { BlockItem, BlockSvgKind, SoftwareApp, SoftwareName } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_SVG_KINDS: BlockSvgKind[] = [
  'sofa_set',
  'palm_tree',
  'spiral_stair',
  'car_plan',
  'curtain_wall',
  'desk_studio',
  'human_figures',
  'sanitary_kit',
  'urban_mass',
  'truss_roof',
];

const ALLOWED_SOFTWARE: SoftwareName[] = [
  'AutoCAD',
  'Revit',
  'SketchUp',
  'Rhino 3D',
  '3ds Max',
  'Lumion',
];

async function createServer() {
  const app = express();
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/ads.txt', (_req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send('google.com, pub-6905486206670848, DIRECT, f08c47fec0942fa0\n');
  });

  // Real CAD / 3D Block Download Endpoint (.dxf for AutoCAD/Revit, .obj for 3D software)
  app.get('/api/download/block/:id', (req, res) => {
    const { id } = req.params;
    const found = INITIAL_BLOCKS.find((b) => b.id === id);

    const querySoftware = typeof req.query.software === 'string' ? req.query.software : '';
    const querySvg = typeof req.query.svgKind === 'string' ? req.query.svgKind : '';
    const queryTitleEn = typeof req.query.titleEn === 'string' ? req.query.titleEn : '';
    const queryScale = typeof req.query.scale === 'string' ? req.query.scale : '';

    const software: SoftwareName = ALLOWED_SOFTWARE.includes(querySoftware as SoftwareName)
      ? (querySoftware as SoftwareName)
      : (found?.software ?? 'AutoCAD');

    const svgKind: BlockSvgKind = ALLOWED_SVG_KINDS.includes(querySvg as BlockSvgKind)
      ? (querySvg as BlockSvgKind)
      : (found?.svgKind ?? 'desk_studio');

    const block: BlockItem = found ?? {
      id,
      title: queryTitleEn || 'بلوك معماري',
      titleEn: queryTitleEn || 'Architecture_Block',
      software,
      category: 'أثاث',
      format: software === 'AutoCAD' || software === 'Revit' ? 'DWG / DXF' : 'SKP / OBJ',
      scale: queryScale || '1:50',
      fileSize: '1.2 MB',
      svgKind,
      authorName: 'Student',
      university: 'Architecture Studio',
      downloads: 0,
      likes: 0,
      createdAt: new Date().toISOString(),
    };

    const isCad2D = block.software === 'AutoCAD' || block.software === 'Revit';
    const safeName = block.titleEn.replace(/[^a-zA-Z0-9_\-]+/g, '_').slice(0, 48) || block.id;

    if (isCad2D) {
      const content = generateDxfBlock(block);
      res.setHeader('Content-Type', 'application/dxf; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}.dxf"`);
      res.send(content);
    } else {
      const content = generateObjBlock(block);
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}.obj"`);
      res.send(content);
    }
  });

  // Direct Software Studio Configuration & Educational Setup Bundle Download
  app.get('/api/download/software/:id', (req, res) => {
    const found = INITIAL_SOFTWARE.find((s) => s.id === req.params.id);
    const name = typeof req.query.name === 'string' ? req.query.name : found?.name;
    const officialUrl =
      typeof req.query.officialUrl === 'string' ? req.query.officialUrl : found?.officialUrl;
    const version = typeof req.query.version === 'string' ? req.query.version : found?.version;

    if (!found && !name) {
      res.status(404).json({ error: 'Software package not found' });
      return;
    }

    const appItem: SoftwareApp = found ?? {
      id: req.params.id,
      name: name || 'Architecture Software',
      subtitle: 'Studio Package',
      vendor: 'Miqyas',
      version: version || '2026',
      size: '1.5 GB',
      os: 'Windows / macOS',
      license: 'Educational',
      category: 'CAD & 2D',
      requirements: { ram: '16 GB RAM', gpu: '4 GB VRAM', storage: '10 GB SSD' },
      highlights: ['Standard metric studio template', 'Architectural layer guide'],
      officialUrl: officialUrl || 'https://www.autodesk.com/education',
      directPackageFile: `${(name || req.params.id).replace(/[^a-zA-Z0-9_\-]+/g, '_')}_Setup.txt`,
      downloads: 0,
      monogram: 'AR',
    };

    const content = generateSoftwareBundle(appItem);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${appItem.directPackageFile}"`);
    res.send(content);
  });

  // Real PDF Architectural Guide / Portfolio Download Endpoint
  app.get('/api/download/pdf/:id', (req, res) => {
    const title = typeof req.query.title === 'string' ? req.query.title : 'Miqyas_Architecture_Guide';
    const category = typeof req.query.category === 'string' ? req.query.category : 'Architecture Standard';
    const summary = typeof req.query.summary === 'string' ? req.query.summary : 'Metric architecture reference sheet';
    const safeName = req.params.id.replace(/[^a-zA-Z0-9_\-]+/g, '_') || 'document';

    const pdfBuffer = generatePdfDocument(title, category, summary);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${safeName}.pdf"`);
    res.send(pdfBuffer);
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Miqyas Architecture Server listening on http://0.0.0.0:${port}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
