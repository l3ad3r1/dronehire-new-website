/* Physical controls stay in the DOM for independent pointer capture. The SVG
 * models the molded case, printed legends, trim and grip texture behind them. */
function createRCShell() {
  const root = document.createElement('div');
  root.className = 'dh-rc';
  root.dataset.mode = 'cine';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Mode 2 remote controller');
  const id = 'rcc' + (createRCShell.serial = (createRCShell.serial || 0) + 1);
  const panel = 'M82 7 Q106 4 159 8 L199 12 Q330 18 461 12 L501 8 Q554 4 578 7 Q622 8 638 38 Q654 80 655 143 Q656 188 620 194 Q594 200 546 196 L466 189 Q330 182 194 189 L114 196 Q66 200 40 194 Q4 188 5 143 Q6 80 22 38 Q38 8 82 7 Z';
  const grip = 'M21 53 Q9 103 11 150 Q13 187 52 189 L82 191 Q53 168 44 139 Q27 89 37 38Z';
  const halves = [0,1].map(side => `
    <g transform="${side?'translate(660 0) scale(-1 1)':''}">
      <rect x="70" y="1" width="82" height="16" rx="6" fill="#36393c"/>
      <rect x="74" y="2" width="74" height="12" rx="5" fill="url(#${id}knurl)"/>
    </g>`).join('');
  const grips = [0,1].map(side => `
    <g transform="${side?'translate(660 0) scale(-1 1)':''}">
      <path d="${grip}" fill="url(#${id}grip)"/>
      <path d="${grip}" fill="url(#${id}dots)"/>
      <path d="M28 36Q9 115 14 161" stroke="#fff" stroke-opacity=".45" fill="none" stroke-width="2"/>
      <path d="M159 11C213 15 215 39 215 82V157Q215 184 194 187" stroke="#858b91" opacity=".43" fill="none"/>
      <path d="M159 12C212 16 214 39 214 82V157Q214 184 194 186" stroke="#fff" opacity=".6" fill="none"/>
    </g>`).join('');
  const labels = [[116,'CLIMB','DESCEND','↶','↷','YAW'],[544,'FORWARD','BACK','‹','›','ROLL']].map(([x,up,down,left,right,axis]) => `
    <g transform="translate(${x} 99)" text-anchor="middle" fill="#30383e" font-family="Arial,sans-serif" font-weight="700">
      <text y="-74" font-size="13">${up}</text>
      <text y="83" font-size="13">${down}</text>
      <text x="-83" y="6" font-size="22">${left}</text>
      <text x="83" y="6" font-size="22">${right}</text>
      <text x="70" y="68" font-size="11">${axis}</text>
    </g>`).join('');
  root.innerHTML = `
    <svg class="rc-case" viewBox="0 0 660 204" aria-hidden="true">
      <defs>
        <linearGradient id="${id}body" x2="0%" y2="100%">
          <stop stop-color="#a4abb0"/><stop offset=".03" stop-color="#f5f7f8"/>
          <stop offset=".13" stop-color="#dfe2e4"/><stop offset=".63" stop-color="#c6cbcf"/>
          <stop offset=".91" stop-color="#b5bbc1"/><stop offset="1" stop-color="#777e86"/>
        </linearGradient>
        <linearGradient id="${id}grip">
          <stop stop-color="#646970"/><stop offset=".32" stop-color="#abb0b5"/><stop offset="1" stop-color="#c4c8cb"/>
        </linearGradient>
        <pattern id="${id}dots" width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r=".8" fill="#151b20" opacity=".26"/>
        </pattern>
        <pattern id="${id}knurl" width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="2" height="4" fill="#838990"/>
        </pattern>
      </defs>
      ${halves}
      <path d="${panel}" transform="translate(0 6)" fill="#52575d"/>
      <path d="${panel}" transform="translate(0 4)" fill="#8f949a"/>
      <path d="${panel}" fill="url(#${id}body)" stroke="#808890"/>
      ${grips}${labels}
      <g text-anchor="middle" fill="#50585e" font-family="Arial,sans-serif">
        <text x="250" y="47" font-size="25" font-style="italic" letter-spacing="-2" font-weight="1000">dji</text>
        <text x="330" y="180" font-size="11" font-weight="700" letter-spacing="2">RC  ·  MODE 2</text>
      </g>
      <g fill="#214432" stroke="#606865" stroke-width="1.5">
        ${[234,245,256,267].map(x=>`<circle cx="${x}" cy="59" r="3.6" fill="#56ea98"/>`).join('')}
      </g>
    </svg>
    <div data-stick="left" aria-label="Left stick, altitude and yaw" title="Up / down · Turn left / right"><div class="rc-knob"></div></div>
    <div data-stick="right" aria-label="Right stick, forward, back and sideways" title="Forward / back · Slide left / right"><div class="rc-knob"></div></div>
    <button type="button" data-mode aria-label="Cycle flight speed" title="Cine / Normal / Sport">
      <span><b>C</b><b>N</b><b>S</b></span><i></i>
    </button>
    <button type="button" data-brake aria-label="Brake and hover" title="Brake and hover">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="56%" height="56%" fill="#33383c"><rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/></svg>
    </button>
    <div class="rc-screen">
      <div><span>ALT</span><strong data-alt>0</strong>m</div>
      <div><span>SPEED</span><strong data-speed>0</strong>m/s</div>
      <div><span>HDG</span><strong data-heading>0</strong>°</div>
    </div>`;
  return root;
}
