// De template zoals dashboard.py hem bouwt: met de awardsmodule op zijn vaste plek
// (zie sjabloon() in scripts/dashboard.py). Tests lezen dit, niet het losse bestand.
import {readFileSync} from 'node:fs';
const lees = f => readFileSync(new URL('../scripts/'+f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const module_ = lees('awards_module.html');
const css = module_.match(/^<style>\n([\s\S]*?)\n<\/style>$/m)[1];
const js = module_.match(/^<script>\n([\s\S]*)\n<\/script>\s*$/m)[1];
export default lees('dashboard_template.html')
  .replace('/*@@AWARDS_CSS@@*/', () => css)
  .replace('/*@@AWARDS_JS@@*/', () => js);
