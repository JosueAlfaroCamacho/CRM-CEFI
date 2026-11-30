import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Normaliza rutas absolutas internas (/index.html, /pages/..., /assets/...) a relativas
// para que el build funcione tanto en raíz (Vercel) como en subcarpetas.
function updatePathsInFile(filePath, rootDir) {
  const content = fs.readFileSync(filePath, 'utf8');
  const fileRelativeToRoot = path.relative(rootDir, filePath);
  const fileDepth = fileRelativeToRoot.split(path.sep).length - 1;
  const prefix = fileDepth > 0 ? '../'.repeat(fileDepth) : './';

  let updatedContent = content;

  // /index.html -> ruta relativa
  updatedContent = updatedContent.replace(/href="\/index\.html"/g, `href="${prefix}index.html"`);

  // /pages/... -> ruta relativa
  updatedContent = updatedContent.replace(/href="\/pages\/([^"]+)"/g, (_, p1) => `href="${prefix}pages/${p1}"`);

  // /assets/... (src o href) -> ruta relativa
  updatedContent = updatedContent.replace(/(href|src)="\/assets\/([^"]+)"/g, (_, attr, p1) => `${attr}="${prefix}assets/${p1}"`);

  if (content !== updatedContent) {
    fs.writeFileSync(filePath, updatedContent);
    console.log(`Rutas actualizadas en: ${fileRelativeToRoot}`);
  }
}

function findHtmlFiles(dir, files = []) {
  const items = fs.readdirSync(dir);
  for (const item of items) {
    const fullPath = path.join(dir, item);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      findHtmlFiles(fullPath, files);
    } else if (item.endsWith('.html')) {
      files.push(fullPath);
    }
  }
  return files;
}

const distDir = path.resolve(__dirname, '../dist');
console.log('Ajustando rutas relativas de CEFI Smart Closer...\n');
const htmlFiles = findHtmlFiles(distDir);
console.log(`Archivos HTML procesados: ${htmlFiles.length}\n`);
htmlFiles.forEach((file) => updatePathsInFile(file, distDir));
console.log('\nRutas listas para despliegue en Vercel / servidor estático.');
