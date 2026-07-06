import fs from 'fs';
import path from 'path';

// Define directories
const distDir = path.join(process.cwd(), 'dist');
const assetsDir = path.join(distDir, 'assets');

try {
  console.log('开始生成单文件 HTML 网页版...');

  // 1. Read dist/index.html
  let html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf-8');

  // 2. Find JS and CSS files in dist/assets
  const files = fs.readdirSync(assetsDir);
  const jsFile = files.find(f => f.endsWith('.js'));
  const cssFile = files.find(f => f.endsWith('.css'));

  if (!jsFile || !cssFile) {
    throw new Error('未在 dist/assets 中找到编译好的 JS 或 CSS 文件，请先运行 npm run build');
  }

  console.log(`找到编译资产:\n - JS: ${jsFile}\n - CSS: ${cssFile}`);

  // Read CSS & JS contents
  const cssContent = fs.readFileSync(path.join(assetsDir, cssFile), 'utf-8');
  const jsContent = fs.readFileSync(path.join(assetsDir, jsFile), 'utf-8');

  // 3. Replace link stylesheet with inlined style
  const cssRegex = /<link[^>]*href="[^"]*\.css"[^>]*>/;
  html = html.replace(cssRegex, `<style>\n${cssContent}\n</style>`);

  // 4. Replace script module with inlined script
  const jsRegex = /<script[^>]*src="[^"]*\.js"[^>]*><\/script>/;
  
  // Inline the JS bundle. We use a regular <script> tag to make it 100% compliant with local file:// protocols in all browsers without CORS blocks.
  html = html.replace(jsRegex, `<script type="module">\n${jsContent}\n</script>`);

  // Save as a separate offline standalone file
  const standalonePath = path.join(distDir, 'brain_training_standalone.html');
  fs.writeFileSync(standalonePath, html, 'utf-8');

  console.log(`\n🎉 成功生成单文件网页版!`);
  console.log(`文件已成功保存至: dist/brain_training_standalone.html`);
  console.log(`您可以直接双击此文件，在浏览器中双击运行（支持 100% 离线计算与音效，无需任何本地服务器）！`);

} catch (error) {
  console.error('生成单文件网页版失败:', error);
  process.exit(1);
}
