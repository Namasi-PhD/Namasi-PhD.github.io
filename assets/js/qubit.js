/* Interactive Bloch sphere on the home page (_includes/qubit.html).
   three.js is fetched only when the section comes near the screen. */
(function(){
  var box = document.getElementById('qubit'); if (!box) return;
  var cv = box.querySelector('canvas');
  var fail = () => { box.querySelector('.qubit-view').innerHTML = '<p class="qubit-none">This 3D view needs WebGL, which this browser has turned off.</p>'; box.querySelectorAll('button').forEach(b => b.disabled = true); };
  var load = () => { var s = document.createElement('script'); s.src = box.dataset.three; s.onload = () => { try { start(); } catch (e){ console.error(e); fail(); } }; s.onerror = fail; document.head.appendChild(s); };
  if (!('IntersectionObserver' in window)) load();
  else { var near = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)){ near.disconnect(); load(); } }, {rootMargin: '600px'}); near.observe(box); }

  function start(){
    const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, PI = Math.PI, h = Math.SQRT1_2;
    /* Bloch (x,y,z) sits at three.js (y,z,x), which keeps rotations right-handed */
    const V = (x, y, z) => new THREE.Vector3(y, z, x), up = new THREE.Vector3(0, 1, 0);
    const G = {H: [[h,0,h], PI, '#9C8CFF'], X: [[1,0,0], PI, '#2DD4BF'], Y: [[0,1,0], PI, '#55C68E'], Z: [[0,0,1], PI, '#86A2FF'], S: [[0,0,1], PI/2, '#E2B84A'], T: [[0,0,1], PI/4, '#F27767'], '√X': [[1,0,0], PI/2, '#5CC8F0']};
    const SEQ = ['H', 'T', 'S', '√X', 'H', 'T', 'Y', 'S'];
    const r = new THREE.WebGLRenderer({canvas: cv, antialias: true, alpha: true}); r.setPixelRatio(Math.min(devicePixelRatio, 2));
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .1, 60), add = m => (scene.add(m), m);
    add(new THREE.HemisphereLight(0xffffff, 0x6a5fc0, .85)); add(new THREE.DirectionalLight(0xffffff, .6)).position.set(-3, 6, 4);
    [[THREE.BackSide, .16, 0], [THREE.FrontSide, .12, 9]].forEach(([side, opacity, o]) => { add(new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), new THREE.MeshPhysicalMaterial({color: 0x9C8CFF, roughness: .1, clearcoat: 1, transparent: true, opacity, side, depthWrite: false}))).renderOrder = o; });
    [['#2DD4BF', PI/2, 0], ['#9C8CFF', 0, 0], ['#5d6f7b', 0, PI/2]].forEach(([c, x, y]) => add(new THREE.Mesh(new THREE.TorusGeometry(1, .006, 8, 128), new THREE.MeshBasicMaterial({color: c}))).rotation.set(x, y, 0));
    [[1,0,0], [0,1,0], [0,0,1]].forEach(p => add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(...p), V(...p.map(q => -q))]), new THREE.LineBasicMaterial({color: 0x4b5b66}))));
    const label = (t, p) => { const c = document.createElement('canvas'); c.width = 160; c.height = 96; const g = c.getContext('2d'); g.font = '600 56px "IBM Plex Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#E5ECEF'; g.fillText(t, 80, 50);
      const s = add(new THREE.Sprite(new THREE.SpriteMaterial({map: new THREE.CanvasTexture(c), depthTest: false}))); s.scale.set(.34, .204, 1); s.position.copy(p); s.renderOrder = 20; };
    label('|0⟩', V(0,0,1.18)); label('|1⟩', V(0,0,-1.18)); label('|+⟩', V(1.22,0,0)); label('|−⟩', V(-1.22,0,0)); label('|+i⟩', V(0,1.24,0)); label('|−i⟩', V(0,-1.24,0));
    const mat = new THREE.MeshStandardMaterial({color: '#9C8CFF', roughness: .35}), arrow = add(new THREE.Group());
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.024, .024, .86, 20), mat), tip = new THREE.Mesh(new THREE.ConeGeometry(.07, .15, 28), mat); shaft.position.y = .43; tip.position.y = .925; arrow.add(shaft, tip);
    add(new THREE.Mesh(new THREE.SphereGeometry(.036, 24, 16), new THREE.MeshStandardMaterial({color: '#E5ECEF'})));
    const axM = new THREE.MeshBasicMaterial({transparent: true, opacity: .6}), ax = add(new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, 2.5, 8), axM)); ax.visible = false;

    const gates = box.querySelector('.qubit-gates'), play = box.querySelector('[data-act=play]'), bars = box.querySelectorAll('.qubit-bar b'), outs = box.querySelectorAll('output');
    gates.innerHTML = Object.keys(G).map(k => `<button type="button" data-g="${k}" style="--c:${G[k][2]}" aria-label="Apply the ${k} gate">${k}</button>`).join('');
    let v = V(0,0,1), from = v, job = null, trail = [], auto = false, si = 0, wait = 0, yaw = .75, pitch = .34, drag = null, idle = 9, last = 0, seen = false;
    const ease = q => q < .5 ? 2*q*q : 1 - Math.pow(2 - 2*q, 2)/2, turn = q => from.clone().applyAxisAngle(job.n, job.a*q);
    const drop = m => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); };
    const lit = k => gates.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.g === k));
    function finish(){ v = turn(1).normalize(); trail.forEach(m => m.geometry.setDrawRange(0, Infinity)); job = null; ax.visible = false; wait = 0; }
    function run(k){
      if (job) finish(); const [n, a, c] = G[k]; from = v.clone(); job = {n: V(...n), a, t: 0, m: null};
      mat.color.set(c); axM.color.set(c); ax.quaternion.setFromUnitVectors(up, job.n); ax.visible = true; lit(k);
      const pts = Array.from({length: 49}, (_, i) => turn(i/48).multiplyScalar(1.004));
      if (pts[0].distanceTo(pts[24]) > .02){ job.m = add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, .014, 8), new THREE.MeshBasicMaterial({color: c, transparent: true}))); job.m.geometry.setDrawRange(0, 0); trail.push(job.m); }
      while (trail.length > 4) drop(trail.shift());
      trail.forEach((m, i) => { m.material.opacity = 1 - (trail.length - 1 - i)*.24; });
    }
    function setAuto(b){ auto = b; wait = 1; play.setAttribute('aria-pressed', b); play.textContent = b ? 'Pause sequence' : 'Play sequence'; }
    box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.g){ setAuto(false); run(b.dataset.g); }
      else if (b === play) setAuto(!auto);
      else { if (job) finish(); v = V(0,0,1); trail.forEach(drop); trail = []; si = 0; setAuto(false); lit(null); } });
    cv.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (!drag) return; yaw -= (e.clientX - drag[0])*.008; pitch += (e.clientY - drag[1])*.006; drag = [e.clientX, e.clientY]; idle = 0; });
    ['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, () => { drag = null; }));
    cv.addEventListener('keydown', e => { const d = {ArrowLeft: [-.12,0], ArrowRight: [.12,0], ArrowUp: [0,.1], ArrowDown: [0,-.1]}[e.key]; if (d){ yaw += d[0]; pitch += d[1]; idle = 0; e.preventDefault(); } });
    const size = () => { const w = cv.clientWidth, H = cv.clientHeight; if (w && H){ r.setSize(w, H, false); cam.aspect = w/H; cam.updateProjectionMatrix(); } }; size();
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(cv); else addEventListener('resize', size);
    function loop(ts){
      if (!seen) return; const dt = Math.min(.05, (ts - last)/1000 || 0); last = ts; idle += dt;
      if (!RM && !drag && idle > 2.5) yaw += .14*dt;
      let now = v;
      if (job){ job.t += dt/1.1; const q = RM ? 1 : ease(Math.min(1, job.t)); now = turn(q); if (job.m) job.m.geometry.setDrawRange(0, Math.floor(job.m.geometry.index.count/3*q)*3); if (RM || job.t >= 1) finish(); }
      else if (auto && (wait += dt) > .7){ run(SEQ[si]); si = (si + 1) % SEQ.length; }
      arrow.quaternion.setFromUnitVectors(up, now.clone().normalize());
      const p = Math.round((1 + now.y)*50); [p, 100 - p].forEach((x, i) => { bars[i].style.width = x + '%'; if (outs[i].textContent !== x + '%') outs[i].textContent = x + '%'; });
      pitch = Math.max(-1.2, Math.min(1.35, pitch)); const d = 4.9*Math.max(1, 1/cam.aspect);
      cam.position.set(Math.sin(yaw)*Math.cos(pitch)*d, Math.sin(pitch)*d, Math.cos(yaw)*Math.cos(pitch)*d); cam.lookAt(0, 0, 0); r.render(scene, cam);
      requestAnimationFrame(loop);
    }
    const see = b => { const was = seen; seen = b; if (b && !was) requestAnimationFrame(loop); };
    if ('IntersectionObserver' in window) new IntersectionObserver(es => see(es[es.length - 1].isIntersecting)).observe(cv); else see(true);
    setAuto(!RM);
  }
})();
