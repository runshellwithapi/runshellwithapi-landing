// The whole video as a pure function of time: draw(ctx, seconds, language).
export const WIDTH = 1920, HEIGHT = 1080, FPS = 30, DURATION = 27, POSTER_AT = 9.0;

const C = {
  pale: "#edf1f2", paper: "#fbfcfc", ink: "#12201d", soft: "#4a5a57",
  green: "#0d3b30", deep: "#082a22", text: "#d5e5df", dim: "#9dbdb2",
  signal: "#ffd02e", rule: "#25554a", white: "#ffffff",
};
const SANS = '"Noto Sans CJK KR", "Noto Sans KR", sans-serif';
const MONO = '"Noto Sans Mono", "DejaVu Sans Mono", monospace';

const TEXT = {
  en: {
    head: ["Run server scripts with curl.", "Keep the privileges out of reach."],
    api: "API server", user: "User", idle: "Idle", running: "Running", done: "Finished, exit code 0",
    accepted: "202  Start requested", busy: "409  Already running", ok: "200  Current status",
    breach: "Now suppose the API server is hacked",
    rows: ["Read a job script", "Read the .env file that holds the token", "Stop a running job",
      "Start another service", "Run a command as root"],
    denied: "Denied", allowedRow: "Start a registered job", allowed: "Allowed",
    end: ["The API server can ask systemd to start a registered job.", "Nothing else."],
  },
  ko: {
    head: ["서버 스크립트를 curl로 실행하세요.", "권한은 넘기지 않고요."],
    api: "API 서버", user: "유저", idle: "대기 중", running: "실행 중", done: "완료, exit code 0",
    accepted: "202  시작을 요청했습니다", busy: "409  이미 실행 중입니다", ok: "200  현재 상태입니다",
    breach: "이제 API 서버가 뚫렸다고 가정해 보면",
    rows: ["작업 스크립트 읽기", "토큰이 든 .env 파일 읽기", "실행 중인 작업 중지",
      "다른 서비스 시작", "root로 명령 실행"],
    denied: "거부", allowedRow: "등록된 작업 시작", allowed: "허용",
    end: ["API 서버는 등록된 작업의 시작만 요청할 수 있습니다.", "그 이상은 없습니다."],
  },
};

const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => 1 - Math.pow(1 - clamp(x), 3);
const inOut = (x) => { x = clamp(x); return x < 0.5 ? 4 * x ** 3 : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const span = (t, from, length) => clamp((t - from) / length);
const mix = (a, b, k) => a + (b - a) * k;

function text(ctx, value, x, y, size, color, { weight = 400, mono = false, align = "left", alpha = 1, tight = 0 } = {}) {
  ctx.globalAlpha = alpha;
  ctx.font = `${weight} ${size}px ${mono ? MONO : SANS}`;
  ctx.letterSpacing = `${tight}px`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
  ctx.letterSpacing = "0px";
  ctx.globalAlpha = 1;
}
function rect(ctx, x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }

const SPLIT = 1080, X = 120, RX = SPLIT + 150;
const URL = "http://127.0.0.1:8080/jobs/haproxy";
const POST = ["curl -X POST \\", '  -H "Authorization: Bearer $TOKEN" \\', `  ${URL}`];
const GET = ["curl \\", '  -H "Authorization: Bearer $TOKEN" \\', `  ${URL}`];
// Key moments, in seconds.
const K = { split: 3.8, type1: 5.0, send1: 6.7, type2: 9.8, send2: 10.7, type3: 14.2, send3: 15.1, breach: 18.0, end: 24.0 };
const STEP = 1.9, RUN = K.send1 + 0.55, DONE = RUN + STEP * 3;

function intro(ctx, t, T) {
  const lift = inOut(span(t, K.split, 0.8));
  T.head.forEach((line, i) => {
    const k = ease(span(t, 0.25 + i * 1.1, 0.7));
    text(ctx, line, X, 530 + i * 128 + (1 - k) * 40 - lift * 900, 104, C.ink, { weight: 900, tight: -3, alpha: k });
  });
}

function token(ctx, t) {
  let x = SPLIT;
  const appear = ease(span(t, K.split + 0.7, 0.4));
  const go = t - K.send1, retry = t - K.send2;
  if (go > 0 && go < 1.1) x = go < 0.55 ? mix(SPLIT - 330, SPLIT + 215, inOut(go / 0.55)) : mix(SPLIT + 215, SPLIT, inOut((go - 0.55) / 0.55));
  if (retry > 0 && retry < 1.0) {
    // Runs into the boundary and is pushed back.
    if (retry < 0.28) x = mix(SPLIT - 330, SPLIT - 84, inOut(retry / 0.28));
    else if (retry < 0.55) x = mix(SPLIT - 84, SPLIT - 190, ease((retry - 0.28) / 0.27));
    else x = mix(SPLIT - 190, SPLIT, inOut((retry - 0.55) / 0.45));
  }
  ctx.globalAlpha = appear;
  rect(ctx, x - 80, 505, 160, 70, C.signal);
  text(ctx, "start", x, 551, 36, C.ink, { weight: 700, mono: true, align: "center", alpha: appear });
}

function typed(ctx, lines, k) {
  let left = Math.floor(lines.join("").length * k);
  lines.forEach((line, i) => {
    text(ctx, line.slice(0, Math.max(0, left)), X, 372 + i * 46, 29, C.soft, { mono: true });
    left -= line.length;
  });
}

function response(ctx, t, at, title, body) {
  const k = ease(span(t, at, 0.3));
  text(ctx, title, X, 578, 42, C.ink, { weight: 700, alpha: k });
  JSON.stringify(body, null, 2).split("\n").forEach((line, i) =>
    text(ctx, line, X, 640 + i * 44, 29, C.soft, { mono: true, alpha: k }));
}

function exchange(ctx, t, T) {
  const k = inOut(span(t, K.split, 0.9));
  if (k === 0) return;
  const edge = mix(WIDTH, SPLIT, k), shift = edge - SPLIT;
  ctx.globalAlpha = k; rect(ctx, 0, 0, edge, HEIGHT, C.paper); ctx.globalAlpha = 1;
  rect(ctx, edge, 0, WIDTH - edge, HEIGHT, C.green);

  text(ctx, T.api, X, 206, 56, C.ink, { weight: 800, alpha: k, tight: -1 });
  text(ctx, `${T.user}  runshellwithapi`, X, 262, 30, C.soft, { alpha: k });
  text(ctx, "systemd", RX + shift, 206, 56, C.white, { weight: 800, tight: -1 });
  text(ctx, `${T.user}  runshellwithapi-job`, RX + shift, 262, 30, C.dim);

  const base = { job: "haproxy", is_running: true, status: "running" };
  if (t < K.type2) {
    typed(ctx, POST, span(t, K.type1, 1.4));
    response(ctx, t, K.send1 + 0.6, T.accepted, { accepted: true, ...base });
  } else if (t < K.type3) {
    typed(ctx, POST, span(t, K.type2, 0.7));
    response(ctx, t, K.send2 + 0.35, T.busy, { accepted: false, ...base });
  } else {
    typed(ctx, GET, span(t, K.type3, 0.7));
    response(ctx, t, K.send3, T.ok, { job: "haproxy", is_running: false, status: "success", exit_code: 0, finished_at: 1798471642 });
  }

  const running = t >= RUN && t < DONE;
  ctx.beginPath();
  ctx.arc(RX + 13 + shift, 392, 13, 0, Math.PI * 2);
  if (t < RUN) { ctx.strokeStyle = C.dim; ctx.lineWidth = 4; ctx.stroke(); }
  else { ctx.fillStyle = running ? C.signal : C.white; ctx.fill(); }
  text(ctx, t < RUN ? T.idle : running ? T.running : T.done, RX + 48 + shift, 406, 40, C.white, { weight: 700 });

  ["git pull --ff-only", "./scripts/validate.sh", "bash ./scripts/install.sh"].forEach((line, i) => {
    const from = RUN + i * STEP, past = t >= from + STEP, now = t >= from && !past, y = 500 + i * 66;
    text(ctx, line, RX + 48 + shift, y, 32, now ? C.white : past ? C.text : C.dim, { mono: true });
    if (now) text(ctx, ">", RX + shift, y, 32, C.signal, { mono: true, weight: 700 });
    if (past) {
      ctx.strokeStyle = C.text; ctx.lineWidth = 4; ctx.beginPath();
      ctx.moveTo(RX + 2 + shift, y - 11); ctx.lineTo(RX + 10 + shift, y - 3); ctx.lineTo(RX + 26 + shift, y - 22); ctx.stroke();
    }
  });
  token(ctx, t);
}

function breach(ctx, t, T) {
  const k = inOut(span(t, K.breach, 0.7));
  if (k === 0) return;
  // The green side takes over the whole frame.
  rect(ctx, mix(SPLIT, 0, k), 0, WIDTH, HEIGHT, k < 1 ? C.green : C.deep);
  if (k === 1) {
    ctx.globalAlpha = 1 - span(t, K.breach + 0.7, 0.4); rect(ctx, 0, 0, WIDTH, HEIGHT, C.green); ctx.globalAlpha = 1;
  }
  const title = ease(span(t, K.breach + 0.5, 0.5));
  text(ctx, T.breach, X, 205, 72, C.white, { weight: 800, tight: -2, alpha: title });
  [...T.rows, T.allowedRow].forEach((row, i) => {
    const last = i === T.rows.length;
    const a = ease(span(t, K.breach + 1.1 + i * 0.42 + (last ? 0.4 : 0), 0.35));
    const y = 345 + i * 112;
    text(ctx, row, X, y, 44, last ? C.white : C.text, { weight: last ? 700 : 400, alpha: a });
    if (last) {
      ctx.font = `700 44px ${SANS}`;
      const w = ctx.measureText(T.allowed).width + 48;
      ctx.globalAlpha = a; rect(ctx, WIDTH - X - w, y - 52, w, 72, C.signal);
      text(ctx, T.allowed, WIDTH - X - w / 2, y, 44, C.ink, { weight: 700, align: "center", alpha: a });
    } else {
      text(ctx, T.denied, WIDTH - X, y, 44, C.text, { align: "right", alpha: a });
      ctx.globalAlpha = a; rect(ctx, X, y + 36, WIDTH - 2 * X, 2, C.rule); ctx.globalAlpha = 1;
    }
  });
}

function ending(ctx, t, T) {
  const k = inOut(span(t, K.end, 0.6));
  if (k === 0) return;
  rect(ctx, 0, mix(HEIGHT, 0, k), WIDTH, HEIGHT, C.pale);
  const y = mix(HEIGHT, 0, k);
  text(ctx, "RunShellWithAPI", X, 520 + y, 104, C.ink, { weight: 700, mono: true, tight: -4 });
  T.end.forEach((line, i) =>
    text(ctx, line, X, 620 + i * 66 + y, 46, C.soft, { alpha: ease(span(t, K.end + 0.5 + i * 0.5, 0.5)) }));
}

export function draw(ctx, t, language) {
  const T = TEXT[language];
  rect(ctx, 0, 0, WIDTH, HEIGHT, C.pale);
  if (t < K.split + 0.9) intro(ctx, t, T);
  if (t < K.breach + 0.7) exchange(ctx, t, T);
  if (t < K.end + 0.6) breach(ctx, t, T);
  ending(ctx, t, T);
}
