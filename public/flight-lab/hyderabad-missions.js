(function (root) {
  const missions = [
    {
      id: 'foundation', title: 'Training pad circuit',
      description: 'Take off, hold a stable position and land on the home pad.',
      steps: [
        { kind: 'takeoff', instruction: 'Take off and rise to at least 2 m.' },
        { kind: 'hold', x: 0, z: 0, minY: 3, maxY: 5, radius: 3, seconds: 5, instruction: 'Hold at 3–5 m above the pad for five seconds.' },
        { kind: 'land', instruction: 'Return to the pad and land gently.' },
      ],
    },
    {
      id: 'bridge', title: 'Durgam Cheruvu bridge inspection',
      description: 'Capture the bridge from two safe viewing positions.',
      steps: [
        { kind: 'takeoff', instruction: 'Take off and rise to at least 2 m.' },
        { kind: 'capture', x: 16, z: -29, minY: 6, maxY: 12, radius: 3, instruction: 'Approach the west bridge viewpoint, hover and capture.' },
        { kind: 'capture', x: 36, z: -12, minY: 6, maxY: 12, radius: 3, instruction: 'Capture the bridge from the southern viewpoint.' },
        { kind: 'land', instruction: 'Return to the pad and land gently.' },
      ],
    },
    {
      id: 'survey', title: 'HITEC City survey',
      description: 'Collect three practice observations around the skyline and lake.',
      steps: [
        { kind: 'takeoff', instruction: 'Take off and rise to at least 2 m.' },
        { kind: 'capture', x: -20, z: -22, minY: 6, maxY: 12, radius: 3, instruction: 'Capture the HITEC skyline viewpoint.' },
        { kind: 'capture', x: 16, z: -29, minY: 6, maxY: 12, radius: 3, instruction: 'Capture the west bridge viewpoint.' },
        { kind: 'capture', x: 34, z: -8, minY: 6, maxY: 12, radius: 3, instruction: 'Capture the lake shore viewpoint.' },
        { kind: 'land', instruction: 'Return to the pad and land gently.' },
      ],
    },
  ];

  function create(id = missions[0].id) {
    const mission = missions.find(item => item.id === id);
    if (!mission) throw new Error('Unknown mission: ' + id);
    return { id, index: 0, progress: 0, score: 0, completed: false, hold: 0, points: 0, message: mission.steps[0].instruction };
  }

  function current(run) {
    return missions.find(item => item.id === run.id)?.steps[run.index] || null;
  }

  function inView(step, state) {
    return state.airborne && state.y >= step.minY && state.y <= step.maxY &&
      Math.hypot(state.x - step.x, state.z - step.z) <= step.radius;
  }

  function captureReady(run, state) {
    const step = current(run);
    return step?.kind === 'capture' && inView(step, state) &&
      Math.hypot(state.vx || 0, state.vz || 0) <= 1.2 && Math.abs(state.vy || 0) <= .5;
  }

  function landingReady(state) {
    return state.airborne && Math.hypot(state.x, state.z) < 2.5 &&
      Math.hypot(state.vx || 0, state.vz || 0) <= 1.2 && Math.abs(state.vy || 0) <= 1;
  }

  function advance(run, points = 100) {
    const mission = missions.find(item => item.id === run.id);
    run.points += points;
    run.index++;
    run.hold = 0;
    run.progress = run.index / mission.steps.length;
    run.score = Math.round(run.points / run.index);
    run.completed = run.index === mission.steps.length;
    run.message = run.completed ? 'Mission complete. Select another mission or repeat.' : current(run).instruction;
  }

  // Call once per simulation frame. Pass action='capture' when the player presses Capture.
  function update(run, state, dt = 0, action = '') {
    const step = current(run);
    if (!step || run.completed) return run;
    const speed = Math.hypot(state.vx || 0, state.vz || 0);
    const distance = Math.hypot(state.x - (step.x || 0), state.z - (step.z || 0));
    const atTarget = (step.kind === 'hold' || step.kind === 'capture') && inView(step, state);
    if (step.kind === 'takeoff' && state.airborne && state.y >= 1.95) advance(run);
    if (step.kind === 'hold') {
      run.hold = atTarget && speed <= .35 && Math.abs(state.vy || 0) <= .25 ? run.hold + Math.max(0, dt) : 0;
      run.progress = (run.index + Math.min(1, run.hold / step.seconds)) / missions.find(item => item.id === run.id).steps.length;
      if (run.hold >= step.seconds) advance(run);
    }
    if (step.kind === 'capture' && action === 'capture') {
      if (!atTarget) run.message = `Move within ${step.radius} m of the viewpoint at ${step.minY}–${step.maxY} m altitude.`;
      else if (!captureReady(run, state)) run.message = 'Brake and hover before capturing.';
      else advance(run, Math.round(100 - 25 * distance / step.radius - 10 * speed / 1.2));
    }
    if (step.kind === 'land' && !state.airborne && state.event?.startsWith('Smooth landing on the home pad')) advance(run);
    return run;
  }

  const api = { missions, create, reset: create, current, captureReady, landingReady, update };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HyderabadMissions = api;
})(typeof window !== 'undefined' ? window : this);
