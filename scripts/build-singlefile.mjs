import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(process.cwd(), 'dist');
const docsDir = path.resolve(process.cwd(), 'docs');
const indexPath = path.join(distDir, 'index.html');

if (!fs.existsSync(indexPath)) {
  throw new Error('dist/index.html not found. Run `npm run build` first.');
}

let html = fs.readFileSync(indexPath, 'utf8');

// Inline external stylesheets
html = html.replace(
  /<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*>/gi,
  (match, href) => {
    const cleanHref = href.replace(/^\.\//, '').replace(/^\//, '');
    const cssPath = path.join(distDir, cleanHref);
    if (!fs.existsSync(cssPath)) return match;
    const css = fs.readFileSync(cssPath, 'utf8');
    return `<style>\n${css}\n</style>`;
  }
);

// Inline module script bundles
html = html.replace(
  /<script\s+[^>]*type=["']module["'][^>]*src=["']([^"']+)["'][^>]*><\/script>/gi,
  (match, src) => {
    const cleanSrc = src.replace(/^\.\//, '').replace(/^\//, '');
    const jsPath = path.join(distDir, cleanSrc);
    if (!fs.existsSync(jsPath)) return match;
    const js = fs.readFileSync(jsPath, 'utf8').replace(/<\/script>/gi, '<\\/script>');
    return `<script type="module">\n${js}\n</script>`;
  }
);

fs.mkdirSync(docsDir, { recursive: true });
fs.writeFileSync(path.join(docsDir, 'index.html'), html, 'utf8');
fs.writeFileSync(path.join(docsDir, '.nojekyll'), '', 'utf8');
console.log(`Generated standalone GitHub Pages bundle: ${path.join(docsDir, 'index.html')} (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB)`);
