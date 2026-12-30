(function (root) {
  'use strict';

  // Weekday Hyderabad peaks ramp up and down over their first and last 30 minutes.
  function scheduledTraffic(now) {
    const ist = new Date(now + 330 * 60000);
    const day = ist.getUTCDay();
    const minute = ist.getUTCHours() * 60 + ist.getUTCMinutes() + ist.getUTCSeconds() / 60;
    if (day === 0 || day === 6) return [false, 'off-peak', 0];
    for (const [start, end, period] of [[480, 660, 'morning'], [1020, 1260, 'evening']]) {
      if (minute >= start && minute < end) {
        return [true, period, Math.min(1, (minute - start) / 30, (end - minute) / 30)];
      }
    }
    return [false, 'off-peak', 0];
  }

  root.setupTrafficPreview = function (onChange) {
    const select = root.document.getElementById('traffic-period');
    const status = root.document.getElementById('traffic-status');
    const labels = {
      morning: 'Morning peak', evening: 'Evening peak',
      peak: 'Peak traffic', 'off-peak': 'Off-peak traffic'
    };
    let last;

    function update() {
      const mode = select.value;
      const state = mode === 'auto' ? scheduledTraffic(Date.now()) :
        [mode !== 'off-peak', mode, mode === 'off-peak' ? 0 : 1];
      const [peak, period, intensity] = state;
      const label = labels[period] + (mode === 'auto' ? ' · Hyderabad time' : ' · Preview');
      if (status.textContent !== label) status.textContent = label;
      if (!last || state.some((value, index) => value !== last[index])) {
        last = state;
        onChange(peak, period, intensity);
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
