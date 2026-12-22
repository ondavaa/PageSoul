import { chromium } from 'playwright';
import { readFile, readdir, writeFile } from 'node:fs/promises';
const browser = await chromium.launch(process.env.PW_BUNDLED ? {} : { channel: 'chrome' });
try {
  const p = await browser.newPage({ viewport: { width: 1800, height: 1400 } });
  await p.addScriptTag({ path: 'node_modules/mermaid/dist/mermaid.min.js' });
  const dir = 'docs/diagrams/';
  for (const file of (await readdir(dir)).filter((f) => f.endsWith('.mmd'))) {
    const source = await readFile(dir + file, 'utf8');
    const svg = await p.evaluate(async (text) => {
      const api = window.mermaid;
      api.initialize({
        startOnLoad: false,
        theme: 'neutral',
        fontFamily: 'Arial',
        flowchart: { htmlLabels: false },
      });
      const { svg } = await api.render('schema', text);
      document.body.innerHTML = svg;
      return svg;
    }, source);
    await writeFile(dir + file.replace('.mmd', '.svg'), svg);
    console.log(file, svg.length);
  }
} finally {
  await browser.close();
}
