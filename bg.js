(() => {
  const canvas = document.getElementById("bg");
  const ctx = canvas && canvas.getContext("2d");
  if (!ctx) return;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  // Site palette tokens: neutral ivory/slate linework with restrained warm amber accent.
  const FG = "240,240,238";
  const MUTED = "138,141,147";
  const ACCENT = "217,165,102";

  const WRAP_MAX = 816; // matches .wrap max-width: 51rem
  const GLYPHS = [".", ".", ":", "+", "/", "\\", "|", "-"];
  const TERM_LINES = [
    { kind: "cmd", text: "ssh sec@lab-node01" },
    { kind: "out", text: "auth: ed25519 verified" },
    { kind: "cmd", text: "nmap -sV 10.10.4.0/24" },
    { kind: "out", text: "443/tcp open  tls 1.3" },
    { kind: "out", text: "22/tcp  open  openssh" },
    { kind: "cmd", text: "tcpdump -i eth0 port 443" },
    { kind: "out", text: "cap: 142 pkts  0 drop" },
    { kind: "cmd", text: "sha256sum backup.enc" },
    { kind: "ok", text: "ok  8f2a..c91d verified" },
    { kind: "cmd", text: "openssl dgst -hmac sha256" },
    { kind: "out", text: "mac: valid  aes-256-cbc" },
    { kind: "cmd", text: "tail -n 3 auth.log" },
    { kind: "ok", text: "ok  session scoped" },
    { kind: "cmd", text: "curl -sI https://local" },
    { kind: "out", text: "HTTP/2 200  hsts on" },
    { kind: "cmd", text: "git status -s" },
    { kind: "out", text: "clean tree · main" },
  ];

  let w = 0;
  let h = 0;
  let dpr = 1;
  let cells = [];
  let arcs = [];
  let wingTrails = [[], []];
  let raf = 0;
  let lastFrame = 0;
  let startTime = performance.now();
  let pausedAt = 0;

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Returns 0..1 visibility multiplier so elements dim gently behind centered text column.
  function marginWeight(x) {
    const wrapLeft = (w - Math.min(w, WRAP_MAX)) * 0.5;
    const wrapRight = w - wrapLeft;
    if (w < 960) return 0.3;
    const edgePad = 48;
    if (x <= wrapLeft) return lerp(0.28, 1, smoothstep(wrapLeft, wrapLeft - edgePad, x));
    if (x >= wrapRight) return lerp(0.28, 1, smoothstep(wrapRight, wrapRight + edgePad, x));
    return 0.28;
  }

  function build() {
    w = innerWidth;
    h = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Sparse ambient telemetry field concentrated toward outer margins.
    const cell = w < 640 ? 54 : 46;
    const cols = Math.ceil(w / cell) + 1;
    const rows = Math.ceil(h / cell) + 1;
    cells = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = c * cell + (r % 2) * (cell * 0.25);
        const mw = marginWeight(px);
        const density = mw > 0.6 ? 0.28 : 0.1;
        if (Math.random() > density) continue;
        cells.push({
          x: px,
          y: r * cell,
          g: GLYPHS[(Math.random() * GLYPHS.length) | 0],
          ph: Math.random() * Math.PI * 2,
          mw,
        });
      }
    }

    // Subtle telemetry arcs connecting laptop corner toward upper sky & flanks.
    const lap = getLaptopAnchor();
    const ox = lap.cx - lap.scale * 0.22;
    const oy = lap.cy - lap.scale * 0.34;
    arcs = [
      {
        p0: [ox, oy],
        p1: [w * 0.56, h * 0.16],
        p2: [w * 0.16, h * 0.24],
        speed: 0.085,
        phase: 0.18,
      },
      {
        p0: [ox + lap.scale * 0.1, oy - lap.scale * 0.04],
        p1: [w * 0.78, h * 0.32],
        p2: [w * 0.88, h * 0.14],
        speed: 0.072,
        phase: 0.62,
      },
      {
        p0: [w * 0.07, h * 0.72],
        p1: [w * 0.19, h * 0.44],
        p2: [w * 0.14, h * 0.18],
        speed: 0.06,
        phase: 0.41,
      },
    ];

    wingTrails = [[], []];
  }

  function quadPoint(arc, t) {
    const u = 1 - t;
    return [
      u * u * arc.p0[0] + 2 * u * t * arc.p1[0] + t * t * arc.p2[0],
      u * u * arc.p0[1] + 2 * u * t * arc.p1[1] + t * t * arc.p2[1],
    ];
  }

  function getLaptopAnchor() {
    const gutter = (w - Math.min(w, WRAP_MAX)) * 0.5;
    if (w >= 1120) {
      const scale = clamp(gutter * 0.84, 185, 295);
      return {
        cx: w - gutter * 0.5 + scale * 0.08,
        cy: h - Math.max(96, scale * 0.44),
        scale,
        alpha: 1,
      };
    }
    if (w >= 720) {
      const scale = clamp(w * 0.22, 165, 210);
      return {
        cx: w - scale * 0.62,
        cy: h - scale * 0.42,
        scale,
        alpha: 0.42,
      };
    }
    const scale = clamp(w * 0.48, 150, 190);
    return {
      cx: w - scale * 0.42,
      cy: h - scale * 0.36,
      scale,
      alpha: 0.24,
    };
  }

  function drawTelemetryField(t) {
    ctx.font = "11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const drift = (t * 2.1) % 46;
    for (const cell of cells) {
      const y = (cell.y - drift + h + 46) % (h + 46) - 23;
      const pulse = 0.5 + 0.5 * Math.sin(t * 0.5 + cell.ph);
      const a = (0.04 + 0.055 * pulse) * (0.45 + 0.55 * cell.mw);
      ctx.fillStyle = `rgba(${FG},${a.toFixed(3)})`;
      ctx.fillText(cell.g, cell.x, y);
    }

    // Subtle radar-compass ring in upper-left corner (editorial STIN reconnaissance motif).
    if (w >= 960) {
      const rx = clamp((w - WRAP_MAX) * 0.25, 86, 175);
      const ry = clamp(h * 0.24, 130, 220);
      const rad = clamp((w - WRAP_MAX) * 0.16, 58, 96);

      ctx.save();
      ctx.translate(rx, ry);

      // Outer dashed azimuth ring rotating imperceptibly slow
      ctx.save();
      ctx.rotate(t * 0.035);
      ctx.strokeStyle = `rgba(${MUTED},0.11)`;
      ctx.lineWidth = 0.75;
      ctx.setLineDash([2, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 4 fine cardinal ticks
      ctx.strokeStyle = `rgba(${FG},0.12)`;
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * (rad - 6), Math.sin(ang) * (rad - 6));
        ctx.lineTo(Math.cos(ang) * (rad + 5), Math.sin(ang) * (rad + 5));
        ctx.stroke();
      }
      ctx.restore();

      // Inner solid guide circle
      ctx.strokeStyle = `rgba(${FG},0.065)`;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.58, 0, Math.PI * 2);
      ctx.stroke();

      // Gentle sweeping bearing line
      const sweep = t * 0.42;
      ctx.strokeStyle = `rgba(${ACCENT},0.14)`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(sweep) * rad, Math.sin(sweep) * rad);
      ctx.stroke();

      // Center crosshair dot
      ctx.fillStyle = `rgba(${ACCENT},0.28)`;
      ctx.beginPath();
      ctx.arc(0, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Subtle bearing micro-label
      ctx.font = "9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = `rgba(${MUTED},0.2)`;
      const deg = String(Math.floor(((sweep * 180) / Math.PI) % 360 + 360) % 360).padStart(3, "0");
      ctx.fillText(`AZ ${deg} · RJW`, 0, rad + 12);

      ctx.restore();
    }
  }

  function drawSignalArcs(t) {
    const baseAlpha = w >= 960 ? 1 : 0.35;
    for (const arc of arcs) {
      // Faint hairline Bezier track
      ctx.beginPath();
      ctx.moveTo(arc.p0[0], arc.p0[1]);
      ctx.quadraticCurveTo(arc.p1[0], arc.p1[1], arc.p2[0], arc.p2[1]);
      ctx.strokeStyle = `rgba(${MUTED},${(0.08 * baseAlpha).toFixed(3)})`;
      ctx.lineWidth = 0.75;
      ctx.setLineDash([2, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Waypoint endpoint dot
      ctx.beginPath();
      ctx.arc(arc.p2[0], arc.p2[1], 1.75, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${FG},${(0.18 * baseAlpha).toFixed(3)})`;
      ctx.fill();

      // Moving amber packet with faint tail
      const head = (t * arc.speed + arc.phase) % 1;
      const tailSteps = 10;
      for (let i = tailSteps; i >= 0; i--) {
        const u = (head - i * 0.011 + 1) % 1;
        if (i > 0 && u > head) continue;
        const [px, py] = quadPoint(arc, u);
        const fade = (1 - i / tailSteps) * marginWeight(px) * baseAlpha;
        if (fade <= 0.01) continue;
        ctx.beginPath();
        ctx.arc(px, py, i === 0 ? 1.9 : 0.9, 0, Math.PI * 2);
        ctx.fillStyle =
          i === 0
            ? `rgba(${ACCENT},${(0.65 * fade).toFixed(3)})`
            : `rgba(${ACCENT},${(0.22 * fade).toFixed(3)})`;
        ctx.fill();
      }
    }
  }

  // Bilinear point inside a 4-corner quad (tl, tr, br, bl)
  function quadLerp(tl, tr, br, bl, u, v) {
    const topX = lerp(tl[0], tr[0], u);
    const topY = lerp(tl[1], tr[1], u);
    const botX = lerp(bl[0], br[0], u);
    const botY = lerp(bl[1], br[1], u);
    return [lerp(topX, botX, v), lerp(topY, botY, v)];
  }

  function strokePoly(pts, closed = true) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (closed) ctx.closePath();
    ctx.stroke();
  }

  function fillPoly(pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fill();
  }

  function drawLaptop(t) {
    const { cx, cy, scale: L, alpha } = getLaptopAnchor();
    if (alpha <= 0.01) return;

    ctx.save();
    ctx.translate(cx, cy);
    // Subtle organic breathing float so it feels calm, not frozen
    ctx.translate(0, Math.sin(t * 0.7) * 2.5);

    // 3/4 isometric perspective coordinates facing slightly left (toward the reading column)
    // Back hinge endpoints
    const hL = [-0.28 * L, 0.02 * L];
    const hR = [0.34 * L, -0.09 * L];

    // Lid top endpoints (angled parallelogram so screen plane accepts exact affine transform)
    const lidDX = -0.06 * L;
    const lidDY = -0.44 * L;
    const lTL = [hL[0] + lidDX, hL[1] + lidDY];
    const lTR = [hR[0] + lidDX, hR[1] + lidDY];

    // Keyboard deck projecting forward-left from the hinge
    const deckDX = -0.22 * L;
    const deckDY = 0.24 * L;
    const dFL = [hL[0] + deckDX, hL[1] + deckDY];
    const dFR = [hR[0] + deckDX, hR[1] + deckDY];

    // Subtle chassis thickness along front lip
    const lip = 0.032 * L;
    const dFLb = [dFL[0], dFL[1] + lip];
    const dFRb = [dFR[0], dFR[1] + lip];
    const hRb = [hR[0], hR[1] + lip * 0.85];

    // Ambient warm screen-cast glow falling across the keyboard deck
    const glowCenter = quadLerp(hL, hR, dFR, dFL, 0.48, 0.32);
    const glow = ctx.createRadialGradient(
      glowCenter[0],
      glowCenter[1],
      L * 0.04,
      glowCenter[0],
      glowCenter[1],
      L * 0.48
    );
    glow.addColorStop(0, `rgba(${ACCENT},${(0.085 * alpha).toFixed(3)})`);
    glow.addColorStop(0.55, `rgba(${ACCENT},${(0.025 * alpha).toFixed(3)})`);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(glowCenter[0], glowCenter[1], L * 0.48, 0, Math.PI * 2);
    ctx.fill();

    // Ground contact shadow ellipse
    ctx.fillStyle = `rgba(0,0,0,${(0.32 * alpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(-0.04 * L, 0.22 * L, 0.42 * L, 0.075 * L, -0.14, 0, Math.PI * 2);
    ctx.fill();

    // --- Chassis lid back thickness bevel ---
    const bevel = 0.016 * L;
    const lidBack = [
      [lTL[0] + bevel, lTL[1] - bevel * 0.35],
      [lTR[0] + bevel, lTR[1] - bevel * 0.35],
      [hR[0] + bevel, hR[1] - bevel * 0.35],
      hR,
      lTR,
      lTL,
    ];
    ctx.fillStyle = `rgba(${FG},${(0.03 * alpha).toFixed(3)})`;
    fillPoly(lidBack);
    ctx.strokeStyle = `rgba(${FG},${(0.14 * alpha).toFixed(3)})`;
    ctx.lineWidth = 0.8;
    strokePoly(lidBack, true);

    // --- Main lid frame ---
    ctx.fillStyle = `rgba(14,15,18,${(0.92 * alpha).toFixed(3)})`;
    fillPoly([lTL, lTR, hR, hL]);
    ctx.strokeStyle = `rgba(${FG},${(0.28 * alpha).toFixed(3)})`;
    ctx.lineWidth = 1.05;
    strokePoly([lTL, lTR, hR, hL]);

    // --- Inner display screen (exact parallelogram inset) ---
    const padX = 0.055;
    const padTop = 0.075;
    const padBot = 0.08;
    const sTL = quadLerp(lTL, lTR, hR, hL, padX, padTop);
    const sTR = quadLerp(lTL, lTR, hR, hL, 1 - padX, padTop);
    const sBR = quadLerp(lTL, lTR, hR, hL, 1 - padX, 1 - padBot);
    const sBL = quadLerp(lTL, lTR, hR, hL, padX, 1 - padBot);

    ctx.fillStyle = `rgba(20,22,27,${(0.95 * alpha).toFixed(3)})`;
    fillPoly([sTL, sTR, sBR, sBL]);
    ctx.strokeStyle = `rgba(${ACCENT},${(0.24 * alpha).toFixed(3)})`;
    ctx.lineWidth = 0.8;
    strokePoly([sTL, sTR, sBR, sBL]);

    // Subtle webcam dot on top bezel
    const cam = quadLerp(lTL, lTR, hR, hL, 0.5, padTop * 0.5);
    ctx.fillStyle = `rgba(${ACCENT},${(0.38 * alpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(cam[0], cam[1], 1.2, 0, Math.PI * 2);
    ctx.fill();

    // --- Perspective-mapped live "ngoprek" terminal inside the screen ---
    const scrW = 240;
    const scrH = 165;
    const ux = (sTR[0] - sTL[0]) / scrW;
    const uy = (sTR[1] - sTL[1]) / scrW;
    const vx = (sBL[0] - sTL[0]) / scrH;
    const vy = (sBL[1] - sTL[1]) / scrH;

    // Determine typing state (used both on screen and for synchronized keycap taps)
    const charsPerSec = 10.5;
    const charTick = Math.floor(t * charsPerSec);
    const activeLineIdx = Math.floor(charTick / 26) % TERM_LINES.length;
    const activeLine = TERM_LINES[activeLineIdx];
    const typedLen = clamp((charTick % 26) + 1, 0, activeLine.text.length);
    const isTyping = activeLine.kind === "cmd" && typedLen < activeLine.text.length;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sTL[0], sTL[1]);
    ctx.lineTo(sTR[0], sTR[1]);
    ctx.lineTo(sBR[0], sBR[1]);
    ctx.lineTo(sBL[0], sBL[1]);
    ctx.closePath();
    ctx.clip();

    ctx.transform(ux, uy, vx, vy, sTL[0], sTL[1]);

    // Screen inner vignette/backlight gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, scrH);
    bgGrad.addColorStop(0, `rgba(${ACCENT},${(0.055 * alpha).toFixed(3)})`);
    bgGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, scrW, scrH);

    // Top mini header strip
    ctx.fillStyle = `rgba(${FG},${(0.06 * alpha).toFixed(3)})`;
    ctx.fillRect(0, 0, scrW, 20);
    ctx.fillStyle = `rgba(${ACCENT},${(0.75 * alpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(11, 10, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(${MUTED},${(0.6 * alpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(20, 10, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = "9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = `rgba(${FG},${(0.45 * alpha).toFixed(3)})`;
    ctx.fillText("tty0 · sec-lab", 32, 10.5);

    // Live mini traffic sparkline on right half of top strip
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const sx = 148 + i * 3.3;
      const wave =
        Math.sin(t * 2.8 + i * 0.55) * 2.4 +
        Math.sin(t * 6.1 + i * 1.1) * 1.2;
      const sy = 10 + wave;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.strokeStyle = `rgba(${ACCENT},${(0.62 * alpha).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Terminal text lines
    const visibleLines = 7;
    ctx.font = "10.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    for (let i = 0; i < visibleLines; i++) {
      const idx =
        (activeLineIdx - (visibleLines - 1 - i) + TERM_LINES.length) %
        TERM_LINES.length;
      const item = TERM_LINES[idx];
      const ly = 36 + i * 17.5;
      const isCurrent = i === visibleLines - 1;
      const shown = isCurrent
        ? item.text.slice(0, typedLen)
        : item.text;

      if (item.kind === "cmd") {
        ctx.fillStyle = `rgba(${ACCENT},${((isCurrent ? 0.92 : 0.65) * alpha).toFixed(3)})`;
        ctx.fillText("$", 11, ly);
        ctx.fillStyle = `rgba(${FG},${((isCurrent ? 0.85 : 0.56) * alpha).toFixed(3)})`;
        ctx.fillText(shown, 22, ly);
        if (isCurrent && Math.floor(t * 2.6) % 2 === 0) {
          const cw = ctx.measureText(shown).width;
          ctx.fillStyle = `rgba(${ACCENT},${(0.85 * alpha).toFixed(3)})`;
          ctx.fillRect(23 + cw, ly - 5, 5.5, 10);
        }
      } else if (item.kind === "ok") {
        ctx.fillStyle = `rgba(${ACCENT},${((isCurrent ? 0.82 : 0.52) * alpha).toFixed(3)})`;
        ctx.fillText(shown, 12, ly);
        if (isCurrent && Math.floor(t * 2.6) % 2 === 0) {
          const cw = ctx.measureText(shown).width;
          ctx.fillStyle = `rgba(${ACCENT},${(0.75 * alpha).toFixed(3)})`;
          ctx.fillRect(14 + cw, ly - 5, 5, 10);
        }
      } else {
        ctx.fillStyle = `rgba(${MUTED},${((isCurrent ? 0.78 : 0.52) * alpha).toFixed(3)})`;
        ctx.fillText(shown, 12, ly);
      }
    }

    // Subtle scan beam drifting gently down the screen
    const scanY = ((t * 26) % (scrH + 40)) - 20;
    const scan = ctx.createLinearGradient(0, scanY - 14, 0, scanY + 14);
    scan.addColorStop(0, "rgba(0,0,0,0)");
    scan.addColorStop(0.5, `rgba(${ACCENT},${(0.08 * alpha).toFixed(3)})`);
    scan.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = scan;
    ctx.fillRect(0, scanY - 14, scrW, 28);

    ctx.restore();

    // --- Hinge seam ---
    ctx.strokeStyle = `rgba(${FG},${(0.24 * alpha).toFixed(3)})`;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(lerp(hL[0], hR[0], 0.1), lerp(hL[1], hR[1], 0.1));
    ctx.lineTo(lerp(hL[0], hR[0], 0.9), lerp(hL[1], hR[1], 0.9));
    ctx.stroke();

    // --- Base chassis / keyboard deck ---
    ctx.fillStyle = `rgba(17,19,23,${(0.92 * alpha).toFixed(3)})`;
    fillPoly([hL, hR, dFR, dFL]);
    ctx.strokeStyle = `rgba(${FG},${(0.26 * alpha).toFixed(3)})`;
    ctx.lineWidth = 1.0;
    strokePoly([hL, hR, dFR, dFL]);

    // Front chassis lip
    ctx.fillStyle = `rgba(12,13,16,${(0.94 * alpha).toFixed(3)})`;
    fillPoly([dFL, dFR, dFRb, dFLb]);
    ctx.strokeStyle = `rgba(${FG},${(0.18 * alpha).toFixed(3)})`;
    ctx.lineWidth = 0.85;
    strokePoly([dFL, dFR, dFRb, dFLb]);

    // Right chassis side wall
    ctx.fillStyle = `rgba(13,14,17,${(0.94 * alpha).toFixed(3)})`;
    fillPoly([hR, dFR, dFRb, hRb]);
    ctx.strokeStyle = `rgba(${FG},${(0.16 * alpha).toFixed(3)})`;
    strokePoly([hR, dFR, dFRb, hRb]);

    // Subtle status LED on front-right lip
    const ledX = lerp(dFL[0], dFR[0], 0.86);
    const ledY = lerp(dFL[1], dFR[1], 0.86) + lip * 0.5;
    const ledPulse = 0.45 + 0.55 * Math.sin(t * 2.2);
    ctx.fillStyle = `rgba(${ACCENT},${((0.3 + 0.5 * ledPulse) * alpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(ledX, ledY, 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Keyboard recessed well
    const kTL = quadLerp(hL, hR, dFR, dFL, 0.08, 0.14);
    const kTR = quadLerp(hL, hR, dFR, dFL, 0.92, 0.14);
    const kBR = quadLerp(hL, hR, dFR, dFL, 0.92, 0.62);
    const kBL = quadLerp(hL, hR, dFR, dFL, 0.08, 0.62);
    ctx.strokeStyle = `rgba(${FG},${(0.09 * alpha).toFixed(3)})`;
    ctx.lineWidth = 0.7;
    strokePoly([kTL, kTR, kBR, kBL]);

    // Keycaps (4 rows × 11 keys, with synchronized soft amber tap highlight!)
    const rowsK = 4;
    const colsK = 11;
    const activeKeyR = isTyping ? (charTick * 3 + 1) % rowsK : -1;
    const activeKeyC = isTyping ? (charTick * 7 + 2) % colsK : -1;

    for (let r = 0; r < rowsK; r++) {
      const v0 = r / rowsK + 0.04;
      const v1 = (r + 1) / rowsK - 0.04;
      for (let c = 0; c < colsK; c++) {
        // Make spacebar span middle columns on bottom row
        let c0 = c;
        let c1 = c + 1;
        if (r === rowsK - 1) {
          if (c === 3) c1 = 8;
          else if (c > 3 && c < 8) continue;
        }
        const u0 = c0 / colsK + 0.012;
        const u1 = c1 / colsK - 0.012;
        const p0 = quadLerp(kTL, kTR, kBR, kBL, u0, v0);
        const p1 = quadLerp(kTL, kTR, kBR, kBL, u1, v0);
        const p2 = quadLerp(kTL, kTR, kBR, kBL, u1, v1);
        const p3 = quadLerp(kTL, kTR, kBR, kBL, u0, v1);

        const hit = r === activeKeyR && c === activeKeyC;
        if (hit) {
          ctx.fillStyle = `rgba(${ACCENT},${(0.32 * alpha).toFixed(3)})`;
          fillPoly([p0, p1, p2, p3]);
          ctx.strokeStyle = `rgba(${ACCENT},${(0.65 * alpha).toFixed(3)})`;
        } else {
          ctx.strokeStyle = `rgba(${FG},${(0.11 * alpha).toFixed(3)})`;
        }
        ctx.lineWidth = 0.65;
        strokePoly([p0, p1, p2, p3]);
      }
    }

    // Trackpad rectangle
    const tpTL = quadLerp(hL, hR, dFR, dFL, 0.34, 0.7);
    const tpTR = quadLerp(hL, hR, dFR, dFL, 0.66, 0.7);
    const tpBR = quadLerp(hL, hR, dFR, dFL, 0.66, 0.92);
    const tpBL = quadLerp(hL, hR, dFR, dFL, 0.34, 0.92);
    ctx.strokeStyle = `rgba(${FG},${(0.13 * alpha).toFixed(3)})`;
    ctx.lineWidth = 0.7;
    strokePoly([tpTL, tpTR, tpBR, tpBL]);

    // Tiny restrained telemetry caption under front edge (desktop only)
    if (w >= 1120) {
      ctx.font = "9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillStyle = `rgba(${MUTED},${(0.32 * alpha).toFixed(3)})`;
      const rx = (12.4 + Math.sin(t * 0.9) * 1.8).toFixed(1);
      ctx.fillText(`rx ${rx}k · tls1.3`, dFR[0], dFRb[1] + 9);
    }

    ctx.restore();
  }

  // Smooth soaring flight pose for Rajawali STIN
  function getHawkPose(t) {
    // Shift start phase so at t = 0 the hawk is already soaring prominently in upper-left sky!
    const u = t * 0.145 + 0.55;
    let x;
    let y;
    let scale;
    let baseAlpha;

    if (w >= 1040) {
      const gutter = (w - WRAP_MAX) * 0.5;
      // Wide graceful soaring figure-arc across left flank & upper horizon
      x = w * 0.14 + Math.sin(u) * Math.min(w * 0.11, gutter * 0.42) + Math.sin(u * 0.5) * (w * 0.04);
      y = h * 0.31 + Math.sin(u * 1.65) * (h * 0.12) - Math.cos(u) * 18;
      scale = clamp(gutter * 0.34, 54, 88);
      baseAlpha = 1;
    } else if (w >= 680) {
      x = w * 0.22 + Math.sin(u) * (w * 0.12);
      y = h * 0.2 + Math.sin(u * 1.65) * 36;
      scale = 52;
      baseAlpha = 0.45;
    } else {
      x = w * 0.72 + Math.sin(u) * (w * 0.14);
      y = h * 0.14 + Math.sin(u * 1.65) * 20;
      scale = 40;
      baseAlpha = 0.3;
    }

    // Approximate velocity tangent for natural pitch angle
    const dt = 0.04;
    const u2 = (t + dt) * 0.145 + 0.55;
    const x2 =
      w >= 1040
        ? w * 0.14 + Math.sin(u2) * Math.min(w * 0.11, ((w - WRAP_MAX) * 0.5) * 0.42) + Math.sin(u2 * 0.5) * (w * 0.04)
        : w >= 680
        ? w * 0.22 + Math.sin(u2) * (w * 0.12)
        : w * 0.72 + Math.sin(u2) * (w * 0.14);
    const y2 =
      w >= 1040
        ? h * 0.31 + Math.sin(u2 * 1.65) * (h * 0.12) - Math.cos(u2) * 18
        : w >= 680
        ? h * 0.2 + Math.sin(u2 * 1.65) * 36
        : h * 0.14 + Math.sin(u2 * 1.65) * 20;

    const dx = x2 - x;
    const dy = y2 - y;
    const facing = dx >= 0 ? 1 : -1;
    const angle = Math.atan2(dy, Math.abs(dx) + 0.001) * 0.48;

    // Realistic soaring rhythm: mostly thermal glide with periodic calm 2-beat wing flaps
    const cycle = t % 7.5;
    let flap = Math.sin(t * 1.15) * 0.12; // subtle soaring flex
    if (cycle > 4.6 && cycle < 6.4) {
      const fPhase = (cycle - 4.6) / 1.8;
      const env = Math.sin(fPhase * Math.PI);
      flap += Math.sin(fPhase * Math.PI * 4) * 0.72 * env;
    }

    const alpha = baseAlpha * (w >= 960 ? lerp(0.55, 1, marginWeight(x)) : 1);
    return { x, y, scale, facing, angle, flap, alpha };
  }

  // Draws one articulated raptor wing (with slotted primary feathers like a real Rajawali)
  function drawWing(side, flap, s, alpha, isFar) {
    // side: 1 = near/lower-right swept perspective wing, -1 = far/upper wing
    const lift = isFar ? -flap * 0.26 - 0.14 : flap * 0.38;
    const flex = isFar ? -Math.sin(flap * 1.4) * 0.08 : Math.sin(flap * 1.4) * 0.12;
    const span = isFar ? 0.92 : 1.18;
    const dir = side; // -1 up/back, +1 down/out

    const rootX = isFar ? 0.14 * s : 0.16 * s;
    const rootY = isFar ? -0.05 * s : 0.02 * s;

    // Wrist (carpal bend) & primary tip coordinates
    const wristX = (0.34 - (isFar ? 0.04 : 0.02)) * s;
    const wristY = (dir * (0.58 * span) + lift * 0.72) * s;

    const tipX = (-0.36 + flex * 0.18) * s;
    const tipY = (dir * (1.22 * span) + lift * 1.18) * s;

    const rootBackX = -0.34 * s;
    const rootBackY = isFar ? -0.02 * s : 0.09 * s;

    // Build graceful wing silhouette with 5 slotted primary feathers at the outer tip
    ctx.beginPath();
    ctx.moveTo(rootX, rootY);
    // Leading edge curving forward to the hawk wrist
    ctx.quadraticCurveTo(
      (0.38 + (isFar ? 0.02 : 0.06)) * s,
      (dir * 0.28 * span + lift * 0.32) * s,
      wristX,
      wristY
    );
    // Swept outer leading edge toward wingtip primary #1
    ctx.quadraticCurveTo(
      0.16 * s,
      (dir * 1.04 * span + lift * 1.02) * s,
      tipX + 0.12 * s,
      tipY - dir * 0.02 * s
    );

    // 5 individually splayed primary wingtip feathers ("fingers" of a soaring eagle/hawk)
    const feathers = [
      { ox: 0.04, oy: 0.07, notchX: -0.04, notchY: -0.08 },
      { ox: -0.1, oy: 0.04, notchX: -0.11, notchY: -0.09 },
      { ox: -0.22, oy: -0.04, notchX: -0.19, notchY: -0.16 },
      { ox: -0.32, oy: -0.14, notchX: -0.26, notchY: -0.25 },
      { ox: -0.38, oy: -0.26, notchX: -0.29, notchY: -0.35 },
    ];
    for (const f of feathers) {
      const fx = tipX + f.ox * s;
      const fy = tipY + dir * f.oy * s;
      const nx = tipX + f.notchX * s;
      const ny = tipY + dir * f.notchY * s;
      ctx.lineTo(fx, fy);
      ctx.lineTo(nx, ny);
    }

    // Trailing edge sweeping cleanly back into the torso
    ctx.quadraticCurveTo(
      -0.46 * s,
      (dir * 0.56 * span + lift * 0.45) * s,
      rootBackX,
      rootBackY
    );
    ctx.closePath();

    // Subtle dark obsidian wing fill for crisp silhouette separation
    ctx.fillStyle = isFar
      ? `rgba(15,16,18,${(0.76 * alpha).toFixed(3)})`
      : `rgba(18,20,24,${(0.86 * alpha).toFixed(3)})`;
    ctx.fill();

    // Outer hairline contour
    ctx.strokeStyle = isFar
      ? `rgba(${FG},${(0.24 * alpha).toFixed(3)})`
      : `rgba(${FG},${(0.38 * alpha).toFixed(3)})`;
    ctx.lineWidth = isFar ? 0.9 : 1.1;
    ctx.stroke();

    // Internal covert feather rib structure (refined architectural engraving detail)
    ctx.strokeStyle = `rgba(${FG},${((isFar ? 0.08 : 0.13) * alpha).toFixed(3)})`;
    ctx.lineWidth = 0.65;
    for (let i = 1; i <= 4; i++) {
      const f = i / 5;
      const sx = lerp(rootX, wristX, f);
      const sy = lerp(rootY, wristY, f);
      const ex = lerp(rootBackX, tipX - 0.18 * s, f);
      const ey = lerp(rootBackY, tipY - dir * 0.25 * s, f);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(
        lerp(sx, ex, 0.45) + 0.04 * s,
        lerp(sy, ey, 0.5),
        ex,
        ey
      );
      ctx.stroke();
    }

    // Subtle warm amber leading-edge highlight glint
    ctx.strokeStyle = `rgba(${ACCENT},${((isFar ? 0.22 : 0.42) * alpha).toFixed(3)})`;
    ctx.lineWidth = isFar ? 0.75 : 1.0;
    ctx.beginPath();
    ctx.moveTo(rootX, rootY);
    ctx.quadraticCurveTo(
      (0.38 + (isFar ? 0.02 : 0.06)) * s,
      (dir * 0.28 * span + lift * 0.32) * s,
      wristX,
      wristY
    );
    ctx.quadraticCurveTo(
      0.16 * s,
      (dir * 1.04 * span + lift * 1.02) * s,
      tipX + 0.12 * s,
      tipY - dir * 0.02 * s
    );
    ctx.stroke();

    // Return local wingtip point for vortex ribbon trail
    return [tipX + 0.04 * s, tipY + dir * 0.07 * s];
  }

  function drawRajawali(t, recordTrail) {
    const pose = getHawkPose(t);
    const { x, y, scale: s, facing, angle, flap, alpha } = pose;
    if (alpha <= 0.01) return;

    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    function toWorld(lx, ly) {
      const fx = lx * facing;
      return [x + fx * cosA - ly * sinA, y + fx * sinA + ly * cosA];
    }

    // Draw trailing wingtip vortex ribbons behind bird
    for (let k = 0; k < 2; k++) {
      const tr = wingTrails[k];
      if (tr.length < 3) continue;
      for (let i = 1; i < tr.length; i++) {
        const f = i / tr.length;
        ctx.beginPath();
        ctx.moveTo(tr[i - 1].x, tr[i - 1].y);
        ctx.lineTo(tr[i].x, tr[i].y);
        ctx.strokeStyle =
          k === 1
            ? `rgba(${ACCENT},${(0.16 * f * alpha).toFixed(3)})`
            : `rgba(${FG},${(0.09 * f * alpha).toFixed(3)})`;
        ctx.lineWidth = 0.7 * f + 0.2;
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(facing, 1);

    // 1. Far upper wing
    const farLocalTip = drawWing(-1, flap, s, alpha, true);

    // 2. Broad fanned 5-feather rudder tail (distinctive hawk-eagle silhouette)
    ctx.beginPath();
    ctx.moveTo(-0.3 * s, -0.05 * s);
    ctx.lineTo(-0.88 * s, -0.26 * s);
    ctx.quadraticCurveTo(-0.98 * s, -0.14 * s, -0.94 * s, -0.07 * s);
    ctx.quadraticCurveTo(-1.02 * s, 0.01 * s, -0.96 * s, 0.07 * s);
    ctx.quadraticCurveTo(-0.97 * s, 0.17 * s, -0.84 * s, 0.22 * s);
    ctx.lineTo(-0.28 * s, 0.08 * s);
    ctx.closePath();
    ctx.fillStyle = `rgba(17,18,22,${(0.9 * alpha).toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${FG},${(0.32 * alpha).toFixed(3)})`;
    ctx.lineWidth = 0.95;
    ctx.stroke();

    // Tail feather dividing ribs
    ctx.strokeStyle = `rgba(${FG},${(0.13 * alpha).toFixed(3)})`;
    ctx.lineWidth = 0.6;
    for (const ty of [-0.14, -0.04, 0.05, 0.13]) {
      ctx.beginPath();
      ctx.moveTo(-0.34 * s, ty * 0.22 * s);
      ctx.lineTo(-0.9 * s, ty * s);
      ctx.stroke();
    }

    // 3. Sleek muscular torso, neck, Javan hawk-eagle crest & hooked beak
    ctx.beginPath();
    ctx.moveTo(-0.36 * s, -0.02 * s);
    // Back line rising gently toward nape
    ctx.quadraticCurveTo(0.02 * s, -0.16 * s, 0.36 * s, -0.11 * s);
    // Crown & subtle Rajawali crest feather sweeping backward (STIN / Elang Jawa signature!)
    ctx.lineTo(0.29 * s, -0.2 * s);
    ctx.lineTo(0.41 * s, -0.16 * s);
    ctx.lineTo(0.34 * s, -0.24 * s);
    ctx.quadraticCurveTo(0.48 * s, -0.17 * s, 0.54 * s, -0.08 * s);
    // Hooked raptor beak
    ctx.quadraticCurveTo(0.67 * s, -0.08 * s, 0.72 * s, 0.01 * s);
    ctx.quadraticCurveTo(0.65 * s, -0.01 * s, 0.59 * s, 0.02 * s);
    // Throat & sweeping chest curve back to tail root
    ctx.quadraticCurveTo(0.5 * s, 0.09 * s, 0.28 * s, 0.12 * s);
    ctx.quadraticCurveTo(-0.04 * s, 0.15 * s, -0.34 * s, 0.06 * s);
    ctx.closePath();
    ctx.fillStyle = `rgba(18,20,24,${(0.95 * alpha).toFixed(3)})`;
    ctx.fill();
    ctx.strokeStyle = `rgba(${FG},${(0.42 * alpha).toFixed(3)})`;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Subtle amber crest + beak highlight edge
    ctx.strokeStyle = `rgba(${ACCENT},${(0.52 * alpha).toFixed(3)})`;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(0.41 * s, -0.16 * s);
    ctx.quadraticCurveTo(0.49 * s, -0.16 * s, 0.54 * s, -0.08 * s);
    ctx.quadraticCurveTo(0.67 * s, -0.08 * s, 0.72 * s, 0.01 * s);
    ctx.stroke();

    // Sharp amber hawk eye glint
    ctx.fillStyle = `rgba(${ACCENT},${(0.88 * alpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0.52 * s, -0.065 * s, Math.max(1.2, 0.022 * s), 0, Math.PI * 2);
    ctx.fill();

    // 4. Near sweeping wing (drawn in front of body for convincing 3D overlap)
    const nearLocalTip = drawWing(1, flap, s, alpha, false);

    ctx.restore();

    if (recordTrail) {
      const farTip = toWorld(farLocalTip[0], farLocalTip[1]);
      const nearTip = toWorld(nearLocalTip[0], nearLocalTip[1]);
      wingTrails[0].push({ x: farTip[0], y: farTip[1], t });
      wingTrails[1].push({ x: nearTip[0], y: nearTip[1], t });
      const maxPts = 32;
      if (wingTrails[0].length > maxPts) wingTrails[0].shift();
      if (wingTrails[1].length > maxPts) wingTrails[1].shift();
    }

    // Subtle reconnaissance micro-bracket near the soaring hawk (desktop only)
    if (w >= 1040 && alpha > 0.35) {
      const bx = x + facing * s * 0.85;
      const by = y - s * 0.72;
      ctx.save();
      ctx.strokeStyle = `rgba(${ACCENT},${(0.22 * alpha).toFixed(3)})`;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(bx - 4, by + 4);
      ctx.lineTo(bx - 4, by - 4);
      ctx.lineTo(bx + 4, by - 4);
      ctx.stroke();

      ctx.font = "8.5px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = `rgba(${MUTED},${(0.32 * alpha).toFixed(3)})`;
      ctx.fillText("RJW-01", bx + 4, by + 5);
      ctx.restore();
    }
  }

  function render(now, recordTrail = true) {
    const t = (now - startTime) * 0.001;
    ctx.clearRect(0, 0, w, h);
    drawTelemetryField(t);
    drawSignalArcs(t);
    drawRajawali(t, recordTrail);
    drawLaptop(t);
  }

  function frame(now) {
    raf = 0;
    if (reduced.matches || document.hidden) return;
    // Cap redraw at ~30fps: silky smooth motion with minimal CPU/battery overhead
    if (now - lastFrame >= 32) {
      lastFrame = now;
      render(now, true);
    }
    raf = requestAnimationFrame(frame);
  }

  function sync() {
    cancelAnimationFrame(raf);
    raf = 0;
    build();
    render(performance.now(), false);
    if (!reduced.matches && !document.hidden) {
      raf = requestAnimationFrame(frame);
    }
  }

  let resizeTimer;
  addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(sync, 120);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      pausedAt = performance.now();
      cancelAnimationFrame(raf);
      raf = 0;
    } else {
      if (pausedAt) startTime += performance.now() - pausedAt;
      pausedAt = 0;
      if (!reduced.matches) raf = requestAnimationFrame(frame);
    }
  });

  reduced.addEventListener("change", sync);
  sync();
})();
