// Simulates the two endpoints. Response bodies match the real API.
const TEXT = {
  en: {
    accepted: "202 Start requested",
    busy: "409 Already running",
    status: "200 Current status",
    running: "Running",
    done: "Finished, exit code 0",
    copy: "Copy",
    copied: "Copied",
    copyFailed: "Could not copy. Select the text instead",
  },
  ko: {
    accepted: "202 시작을 요청했습니다",
    busy: "409 이미 실행 중입니다",
    status: "200 현재 상태입니다",
    running: "실행 중",
    done: "완료, exit code 0",
    copy: "복사",
    copied: "복사했습니다",
    copyFailed: "복사하지 못했습니다. 직접 선택해 주세요",
  },
};
const text = TEXT[document.documentElement.lang];
const STEP_MS = 1600;
const demo = document.querySelector("#demo");
const el = (id) => document.getElementById(id);
const steps = [...demo.querySelectorAll(".script li")];
const url = "http://127.0.0.1:8080/jobs/haproxy";
const auth = '-H "Authorization: Bearer $TOKEN"';

let finishedAt = null;
const running = () => demo.dataset.state === "running";

function show(request, code, body) {
  el("request").textContent = request;
  el("code").textContent = code;
  el("response").textContent = JSON.stringify(body, null, 2);
}

function animate(name) {
  demo.classList.remove("crossing", "refused");
  void demo.offsetWidth; // restart the animation when clicked again
  demo.classList.add(name);
}

function runStep(index) {
  steps.forEach((li, i) => {
    li.classList.toggle("past", i < index);
    li.classList.toggle("now", i === index);
  });
  if (index < steps.length) {
    setTimeout(runStep, STEP_MS, index + 1);
    return;
  }
  finishedAt = Math.floor(Date.now() / 1000);
  demo.dataset.state = "done";
  el("unit").textContent = text.done;
}

el("start").addEventListener("click", () => {
  const accepted = !running();
  animate(accepted ? "crossing" : "refused");
  show(
    `curl -X POST \\\n  ${auth} \\\n  ${url}`,
    accepted ? text.accepted : text.busy,
    { accepted, job: "haproxy", is_running: true, status: "running" },
  );
  if (accepted) {
    demo.dataset.state = "running";
    el("unit").textContent = text.running;
    runStep(0);
  }
});

el("status").addEventListener("click", () => {
  const done = demo.dataset.state === "done";
  show(`curl \\\n  ${auth} \\\n  ${url}`, text.status, {
    job: "haproxy",
    is_running: running(),
    status: running() ? "running" : done ? "success" : "never_run",
    exit_code: done ? 0 : null,
    finished_at: done ? finishedAt : null,
  });
});

for (const block of document.querySelectorAll(".block")) {
  if (!navigator.clipboard) break; // needs HTTPS or localhost
  const button = document.createElement("button");
  button.type = "button";
  button.className = "copy";
  button.textContent = text.copy;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(block.querySelector("code").textContent);
      button.textContent = text.copied;
    } catch {
      button.textContent = text.copyFailed;
    }
    setTimeout(() => (button.textContent = text.copy), 2000);
  });
  block.append(button);
}
