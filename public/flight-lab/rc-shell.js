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
  // Keep the gimbals and switch centres fixed across interchangeable shells.
  const racer='M10 161L25 67Q35 6 109 6H140L210 15H450L520 6H551Q625 6 635 67L650 161Q657 199 619 199L526 192L454 187H206L134 192L41 199Q3 199 10 161Z';
  const field='M7 33L31 9H185L201 15H459L475 9H629L653 33V175L631 195H472L456 189H204L188 195H29L7 175Z';
  const bumpers=[0,1].map(side=>`
    <g transform="${side?'translate(660 0) scale(-1 1)':''}">
      <path d="M54 10H29L6 33V173L28 195H56L36 173V32Z" fill="#15191b" stroke="#464d4e" stroke-width="3"/>
      <path d="M12 56H32M12 67H32M12 78H32M12 127H32M12 138H32M12 149H32" stroke="var(--rc-trim)" stroke-width="4"/>
      <path d="M219 23L208 35V169L218 180" fill="none" stroke="#121615" stroke-width="4"/>
      ${[32,172].map(y=>`<circle cx="26" cy="${y}" r="7" fill="#72797b" stroke="#090b0c" stroke-width="3"/><path d="M22 ${y}h8" stroke="#191c1e" stroke-width="3"/>`).join('')}
    </g>`).join('');
  const labels = [[116,'CLIMB','DESCEND','↶','↷','YAW'],[544,'FORWARD','BACK','‹','›','ROLL']].map(([x,up,down,left,right,axis]) => `
    <g transform="translate(${x} 99)" text-anchor="middle" fill="var(--rc-ink,#30383e)" font-family="Arial,sans-serif" font-weight="700">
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
        <pattern id="${id}carbon" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <rect width="10" height="10" fill="#202328"/><path d="M0 0H5V5H0ZM5 5H10V10H5Z" fill="#33363a"/>
        </pattern>
        <linearGradient id="${id}field" x2="0%" y2="100%">
          <stop stop-color="var(--rc-trim)"/><stop offset=".09" stop-color="var(--rc-shell)"/>
          <stop offset=".78" stop-color="var(--rc-shell)"/><stop offset="1" stop-color="#141916"/>
        </linearGradient>
      </defs>
      ${halves}
      <g class="rc-original">
        <path d="${panel}" transform="translate(0 6)" fill="#52575d"/>
        <path d="${panel}" transform="translate(0 4)" fill="#8f949a"/>
        <path d="${panel}" fill="url(#${id}body)" stroke="#808890"/>
        ${grips}
        <g text-anchor="middle" fill="#50585e" font-family="Arial,sans-serif">
          <text x="250" y="47" font-size="25" font-style="italic" letter-spacing="-2" font-weight="1000">dji</text>
          <text x="330" y="180" font-size="11" font-weight="700" letter-spacing="2">MAVIC 3 PRO  ·  MODE 2</text>
        </g>
      </g>
      <g class="rc-racer">
        <path d="${racer}" fill="url(#${id}carbon)" stroke="#090b0d" stroke-width="8"/>
        <path d="M18 150L23 119M31 83L35 62Q43 16 82 15M642 150L637 119M629 83L625 62Q617 16 578 15M213 183H447" fill="none" stroke="var(--rc-trim)" stroke-width="5"/>
        <path d="M228 45L239 26H249L238 45ZM243 45L254 26H264L253 45ZM258 45L269 26H279L268 45Z" fill="var(--rc-trim)"/>
        <text x="330" y="178" text-anchor="middle" font-size="12" font-weight="bold" letter-spacing="2" fill="var(--rc-trim)">DJI FPV</text>
      </g>
      <g class="rc-field">
        <path d="${field}" fill="url(#${id}field)" stroke="#101414" stroke-width="8"/>
        ${bumpers}
        <g class="rc-farm" fill="var(--rc-trim)">
          <path d="M251 48Q224 47 229 26Q250 27 251 48M254 45Q251 22 272 21Q273 43 254 45"/>
          <text x="330" y="180" text-anchor="middle" font-size="13" font-weight="bold" letter-spacing="2">AGRAS T25</text>
        </g>
        <g class="rc-sar" fill="#fff">
          <path d="M245 22H255V31H264V41H255V50H245V41H236V31H245Z"/>
          <text x="330" y="180" text-anchor="middle" font-size="13" font-weight="bold" letter-spacing="2">MATRICE 30T</text>
        </g>
      </g>
      ${labels}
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
