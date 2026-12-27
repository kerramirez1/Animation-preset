import { actionTimes } from './action-map.mjs';

const el = (id) => document.getElementById(id);
const stages = ['Before', 'Prepare', 'Impact', 'Result', 'Reaction'];
export function actionReview({ jump, diagnostic, save, available }) {
  const list = el('actionList'),
    label = el('actionStatus'),
    saveButton = el('saveReview');
  const seen = new Set(),
    checks = [];
  let report,
    session,
    revision,
    ready = false;
  const silent = () => el('silentReview').checked;
  function reset() {
    report = session = undefined;
    ready = false;
    seen.clear();
    checks.length = 0;
    list.replaceChildren();
    label.textContent = 'Run Look Check to measure the approved actions.';
    saveButton.hidden = true;
  }
  function draw(result, current) {
    reset();
    report = result;
    session = current;
    revision = current.cameraRevision;
    if (result.status === 'LEGACY') {
      label.textContent = 'Legacy episode · no approved V3 action map';
      return;
    }
    const count = (key) => result.rows.filter((r) => r.status === key).length;
    label.textContent =
      'V3 ' +
      result.status +
      ' · ' +
      result.passed +
      '/' +
      result.total +
      ' required · ' +
      Math.floor(100 * result.coverage) +
      '% · ' +
      count('MISSING') +
      ' missing · ' +
      count('PARTIAL') +
      ' partial · ' +
      count('NO_CONTACT') +
      ' contact · ' +
      count('TIMING_MISMATCH') +
      ' timing · ' +
      count('NOT_VISIBLE') +
      ' hidden · ' +
      count('CONTINUITY_ERROR') +
      ' continuity · ' +
      result.warnings.length +
      ' activity flags';
    for (const r of [...result.rows, ...result.warnings]) {
      const box = document.createElement('section'),
        btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.grade = r.severity;
      btn.textContent = [
        r.status,
        'F' + r.frame,
        r.time.toFixed(3) + ' s',
        r.actionId,
        r.actorId,
        r.verb,
        r.targetId,
        r.sourcePhrase,
        r.reason,
        r.repair,
      ]
        .filter(Boolean)
        .join(' · ');
      btn.onclick = () => jump(r.time, false);
      box.append(btn);
      if (r.samples) {
        const text = document.createElement('p');
        text.textContent = [
          r.travel + ' m travel',
          r.contactFrames + ' contact',
          r.heldFrames + ' held',
          r.visibleFrames + '/' + r.samples + ' visible',
          r.review,
        ]
          .filter(Boolean)
          .join(' · ');
        if (r.travel !== undefined) box.append(text);
        const b = current.doc.actionMap.actions.find((b) => b.actionId === r.actionId);
        actionTimes(b).forEach((t, i) => {
          const snap = document.createElement('button');
          snap.type = 'button';
          snap.textContent = stages[i];
          snap.onclick = () =>
            jump(t, true, () => {
              seen.add(snap);
              snap.setAttribute('aria-pressed', 'true');
            });
          box.append(snap);
        });
      }
      const line = document.createElement('label'),
        check = document.createElement('input');
      check.type = 'checkbox';
      checks.push(check);
      line.append(check, document.createTextNode(' Reviewed in silent phone view'));
      box.append(line);
      list.append(box);
    }
  }
  function confirmed() {
    return (
      ready &&
      report?.status === 'PASS' &&
      session.cameraRevision === revision &&
      seen.size === report.rows.length * 5 &&
      checks.every((c) => c.checked) &&
      available()
    );
  }
  function finish(rows) {
    ready =
      !!rows.length &&
      rows.every((r) => r.status !== 'FAIL') &&
      el('view').width / el('view').height === 9 / 16;
    saveButton.hidden = !(
      diagnostic &&
      ready &&
      report?.status === 'PASS' &&
      document.body.dataset.revision
    );
  }
  saveButton.onclick = () => {
    if (!confirmed()) {
      label.textContent =
        'Inspect all five silent stages per action, resolve activity flags and load required audio.';
      return;
    }
    if (
      !confirm(
        'Confirm silent storytelling, mobile framing, timing and all activity findings for this revision?',
      )
    )
      return;
    save({
      version: 3,
      revision: document.body.dataset.revision,
      reviewed: report.rows.map((r) => r.actionId),
      silent: true,
      mobile: true,
    });
  };
  return { reset, draw, finish, confirmed, silent };
}
