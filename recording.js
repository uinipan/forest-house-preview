window.enableParticleRecording = function enableParticleRecording(canvas, onStatus) {
  const toggle = document.querySelector("#record-toggle");
  const timer = document.querySelector("#record-time");
  const download = document.querySelector("#record-download");
  const modelName = document.querySelector("#model-name");

  if (typeof canvas.captureStream !== "function" || typeof MediaRecorder !== "function") {
    toggle.title = "当前浏览器不支持录制画布";
    toggle.textContent = "当前浏览器无法录制";
    return;
  }

  let active;
  let videoUrl;
  const supportedTypes = ["video/mp4", "video/webm;codecs=vp8", "video/webm"];
  toggle.disabled = false;

  function release(session) {
    clearInterval(session.clock);
    for (const track of session.stream.getTracks()) track.stop();
    active = undefined;
    toggle.disabled = false;
    toggle.textContent = "开始录制";
    toggle.removeAttribute("data-recording");
    timer.hidden = true;
  }

  function finish(session) {
    if (active !== session) return;
    const type = session.chunks[0]?.type || session.recorder.mimeType || "video/webm";
    const clip = new Blob(session.chunks, { type });
    release(session);
    if (!clip.size) {
      onStatus("没有录到画面，请重新录制。");
      return;
    }

    if (videoUrl) URL.revokeObjectURL(videoUrl);
    videoUrl = URL.createObjectURL(clip);
    download.href = videoUrl;
    download.download = `${session.name}-粒子录像.${type.startsWith("video/mp4") ? "mp4" : "webm"}`;
    download.hidden = false;
    download.click();
    onStatus("录像已生成");
  }

  function updateClock(started) {
    const seconds = Math.floor((performance.now() - started) / 1000);
    const pad = value => String(value).padStart(2, "0");
    timer.textContent = `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
  }

  function start() {
    let stream;
    try {
      stream = canvas.captureStream(30);
      const name = modelName.textContent.trim().replace(/[<>:"/\\|?*]/g, "-") || "粒子模型";
      let session;
      for (const type of [...supportedTypes, ""]) {
        if (type && MediaRecorder.isTypeSupported?.(type) === false) continue;
        try {
          const recorder = new MediaRecorder(stream, type ? { mimeType: type } : {});
          const attempt = { recorder, stream, name, chunks: [] };
          recorder.addEventListener("dataavailable", event => {
            if (event.data.size) attempt.chunks.push(event.data);
          });
          recorder.addEventListener("stop", () => finish(attempt), { once: true });
          recorder.addEventListener("error", () => {
            if (active !== attempt) return;
            release(attempt);
            onStatus("录制中断，请重试。");
          }, { once: true });
          recorder.start(500);
          session = attempt;
          break;
        } catch {
          // Some browsers advertise a format that fails to start with this canvas.
        }
      }
      if (!session) throw new Error("MediaRecorder could not start");
      active = session;
      const started = performance.now();
      updateClock(started);
      session.clock = setInterval(() => updateClock(started), 250);
      timer.hidden = false;
      toggle.setAttribute("data-recording", "");
      toggle.textContent = "停止并保存";
      onStatus("");
    } catch {
      for (const track of stream?.getTracks() ?? []) track.stop();
      onStatus("无法开始录制，请尝试用支持画布录制的浏览器打开。");
    }
  }

  toggle.addEventListener("click", () => {
    if (!active) {
      start();
      return;
    }
    if (active.recorder.state === "inactive") return;
    toggle.disabled = true;
    toggle.textContent = "正在保存…";
    active.recorder.stop();
  });
};
