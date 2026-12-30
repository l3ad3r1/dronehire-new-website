(function (root) {
  'use strict';

  // The preview can override the Hyderabad clock without changing its schedule.
  root.setupTrafficPreview = function (onChange) {
    const select = root.document.getElementById('traffic-period');
    const status = root.document.getElementById('traffic-status');
    let lastPeak;

    function update() {
      const mode = select.value;
      const peak = mode === 'peak' || (mode === 'auto' && root.hyderabadPeakPeriod(Date.now()));
      status.textContent = (peak ? 'Peak traffic' : 'Off-peak traffic') +
        (mode === 'auto' ? ' · Hyderabad time' : ' · Preview');
      if (peak !== lastPeak) {
        lastPeak = peak;
        onChange(peak);
      }
    }

    select.addEventListener('change', update);
    const timer = root.setInterval(update, 15000);
    update();
    return function () {
      root.clearInterval(timer);
      select.removeEventListener('change', update);
    };
  };
})(globalThis);
