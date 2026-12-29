/* Build peykan-3d.html: inline styles.css and dist/game.js into index.html. */
import fs from 'node:fs';

const css = fs.readFileSync('styles.css', 'utf8');
const js = fs.readFileSync('dist/game.js', 'utf8').replace(/<\/script/gi, '<\\/script');
let html = fs.readFileSync('index.html', 'utf8');

html = html.replace('<link rel="stylesheet" href="styles.css">', () => '<style>\n' + css + '\n</style>');
html = html.replace('<script src="dist/game.js"></script>', () => '<script>\n' + js + '\n</script>');

if (html.includes('src="dist/game.js"') || html.includes('href="styles.css"')) {
  console.error('build-single: external references were not inlined');
  process.exit(1);
}
fs.writeFileSync('peykan-3d.html', html);
console.log('peykan-3d.html', html.length, 'bytes');
