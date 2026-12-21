(async function film() {
  const cue = __CUE__;
  const step = (act, id, value) => dispatch({ dataset: { act, id, value } });
  const done = async () => {
    document.activeElement?.blur();
    // The render browser uses AM/PM. Show the same value in the local 24-hour format.
    for (const input of document.querySelectorAll("input[type=time]")) {
      const value = input.value;
      input.type = "text";
      input.value = value;
      input.placeholder = "--:--";
    }
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    document.documentElement.dataset.ready = "true";
  };
  await setDate(today());
  const [first, second, last] = state.jobs;
  if (cue === 0) return done();
  await step("new");
  if (cue === 1) return done();
  const e = el("#job-form").elements;
  e.start.value = "12:35";
  if (cue === 17) return done();
  e.work.value = 60;
  if (cue === 18) return done();
  e.address.value = stops[3][0];
  if (cue === 19) return done();
  e.title.value = "Диагностика водонагревателя";
  if (cue === 20) return done();
  await step("sample");
  if (cue === 2) return done();
  await checkForm();
  if (cue === 3) return done();
  await step("mode", null, "bus");
  if (cue === 4) return done();
  await step("mode", null, "car");
  await checkForm();
  if (state.jobs.length !== 4) throw Error("save");
  if (cue === 5) return done();
  await step("share", second.id);
  if (cue === 6) return done();
  await sendVisit(second, el("#send-form"));
  if (cue === 21) return done();
  closeModal();
  const inbox = async (time) => {
    const visit = await loadVisit(date, second.id);
    if (!visit.message?.includes(time) || visit.phone) throw Error("missing notice");
    renderInbox(visit);
    return done();
  };
  if (cue === 22) return inbox("10:30");
  const guest = async () => {
    client = await loadVisit(date, second.id);
    renderClient();
    return done();
  };
  if (cue === 7) return guest();
  await respond(date, second.id, "yes");
  state = await loadDay(date);
  selected = second.id;
  render();
  if (cue === 8) return guest();
  if (cue === 9) return done();
  selected = first.id;
  render();
  if (cue === 10) return done();
  await step("delay", first.id);
  if (cue === 11) return done();
  await submitDelay();
  if (cue === 12) return done();
  closeModal();
  if (cue === 13) return done();
  if (cue === 14) return guest();
  const p = getJob(second.id).proposal;
  if (p.time !== 645) throw Error("wrong delay");
  client = await loadVisit(date, second.id);
  if (cue === 23) return inbox("10:45");
  renderClient();
  if (el("textarea") || el("#callback-form input")) throw Error("unnecessary callback fields");
  await requestCallback(el("#callback-form"));
  if (!needsCall(client) || client.start !== 630 || client.phone) throw Error("callback");
  if (cue === 24) return done();
  state = await loadDay(date);
  selected = second.id;
  render();
  if (cue === 25) return done();
  if (cue === 26) {
    let copied = "";
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value) => {
          copied = value;
        },
      },
    });
    const copy = el('[data-act="copy-phone"][data-id="' + second.id + '"]');
    await dispatch(copy);
    if (copied !== second.phone || !copy.classList.contains("copied")) throw Error("copy phone");
    return done();
  }
  await step("propose", second.id);
  if (cue === 29) return done();
  el("#new-time").value = "16:30";
  previewDelay();
  if (cue === 27) return done();
  await submitDelay();
  closeModal();
  if (!(await loadVisit(date, second.id)).message.includes("16:30")) throw Error("repeat notice");
  if (cue === 28) return guest();
  await respond(date, second.id, "accept", getJob(second.id).proposal.id);
  state = await loadDay(date);
  selected = second.id;
  render();
  if (
    getJob(second.id).start !== 990 ||
    getJob(last.id).start !== 840 ||
    !state.jobs.some((j) => j.start === 755)
  )
    throw Error("consent");
  if (cue === 15) return guest();
  if (cue === 16) return done();
})().catch((err) => {
  document.documentElement.dataset.failed = err.stack;
});
