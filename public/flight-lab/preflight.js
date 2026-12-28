/* Preflight exercise. All telemetry and the return-path scenario are simulated. */
function createPreflight({locations, onLocation, onLaunch, onCancel, battery = () => 100}) {
  const dialog = document.createElement('dialog');
  dialog.className = 'pf-dialog';
  dialog.setAttribute('aria-labelledby', 'pf-title');
  dialog.innerHTML = `
    <div class="pf-kicker">DRONE<span>HIRE</span> &nbsp; / &nbsp; MAVIC 3 PRO · SIMULATOR</div>
    <div class="pf-line">
      <h1 id="pf-title">Preflight check</h1>
      <output aria-live="polite"></output>
    </div>
    <progress max="5" value="0" aria-label="Checks completed"></progress>
    <label class="pf-line pf-site">Launch site <select autofocus></select></label>
    <div class="pf-row">
      <div><strong>Aircraft &amp; controller</strong><p id="pf-telemetry">Test the link, sensors and battery.</p></div>
      <button id="pf-test" type="button">Run test</button>
    </div>
    <label class="pf-row">
      <input type="checkbox">
      <span><strong>Propellers checked</strong><span>Arms unfolded, blades secure and undamaged.</span></span>
    </label>
    <label class="pf-row">
      <input type="checkbox">
      <span><strong>Launch area checked</strong><span>Check for people, wires and overhead obstacles.</span></span>
    </label>
    <div class="pf-row">
      <div><strong>Home point</strong><p id="pf-home"></p></div>
      <button id="pf-pin" type="button">Set home</button>
    </div>
    <label class="pf-row pf-return">
      <span><strong>Return altitude</strong><span>Practice route · 40 m rooftop</span></span>
      <select aria-label="Practice return altitude above launch">
        <option value="">Choose</option>
        <option value="30">30 m</option>
        <option value="40">40 m</option>
        <option value="60">60 m</option>
      </select>
    </label>
    <p class="pf-feedback" role="status"></p>
    <div class="pf-line pf-actions">
      <button id="pf-reset" type="button">Reset</button>
      <button id="pf-launch" type="button" disabled>Launch drone &nbsp; ↑</button>
    </div>
    <div class="pf-line pf-note">
      <span>Practice only · No real flight clearance</span>
      ${onCancel ? '<button id="pf-cancel" type="button">Cancel</button>' : '<a href="/training/lessons" target="_top">Flight school →</a>'}
    </div>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const site = find('.pf-site select'), altitude = find('.pf-return select');
  const [props, area] = dialog.querySelectorAll('input');
  const test = find('#pf-test'), pin = find('#pf-pin'), launch = find('#pf-launch');
  locations.forEach((name, index) => site.add(new Option(name, index)));

  function refresh() {
    const clearsRoof = Number(altitude.value) > 40;
    const count = [test.disabled, props.checked, area.checked, pin.disabled, clearsRoof].filter(Boolean).length;
    find('output').textContent = count + ' / 5';
    find('progress').value = count;
    find('#pf-telemetry').textContent = test.disabled ? 'Linked · Sensors OK · Battery ' + battery() + '%' : 'Test the link, sensors and battery.';
    test.textContent = test.disabled ? '✓ Passed' : 'Run test';
    pin.textContent = pin.disabled ? '✓ Saved' : 'Set home';
    find('#pf-home').textContent = locations[site.selectedIndex];
    const wrong = Boolean(altitude.value) && !clearsRoof;
    altitude.setAttribute('aria-invalid', String(wrong));
    launch.disabled = count !== 5;
    const status = find('.pf-feedback');
    status.textContent = wrong ? 'Too low. Choose a height above the practice rooftop.'
      : !launch.disabled ? 'All checks complete. Ready for simulated takeoff.'
      : clearsRoof ? 'Return path clears the roof. Finish the remaining checks.'
      : 'Choose a return height that clears the rooftop.';
  }

  function reset() {
    test.disabled = pin.disabled = props.checked = area.checked = false;
    altitude.value = '';
    refresh();
  }
  function open(index) {
    site.selectedIndex = index;
    reset();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  site.onchange = () => {
    reset();
    onLocation(site.selectedIndex);
  };
  test.onclick = () => { test.disabled = true; refresh(); props.focus(); };
  pin.onclick = () => { pin.disabled = true; refresh(); altitude.focus(); };
  props.onchange = area.onchange = altitude.onchange = refresh;
  find('#pf-reset').onclick = () => { reset(); site.focus(); };
  launch.onclick = () => {
    refresh();
    if (!dialog.open || launch.disabled) return;
    dialog.close();
    onLaunch(site.selectedIndex);
  };
  function cancel() {
    if (!onCancel || !dialog.open) return;
    dialog.close();
    onCancel();
  }
  if (onCancel) find('#pf-cancel').onclick = cancel;
  if (locations.length === 1) site.disabled = true;
  dialog.addEventListener('cancel', event => { event.preventDefault(); cancel(); });
  dialog.addEventListener('keydown', event => event.stopPropagation());
  return {open};
}
