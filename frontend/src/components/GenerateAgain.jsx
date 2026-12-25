import { useRef, useState } from 'react';
import { api } from '../api.js';
import { isKeyProblem, KeyDialog } from './KeyDialog.jsx';

/** Shown only when the question can be generated again. `onWorking` lets the page block other actions meanwhile. */
export function GenerateAgain({ question, disabled, onWorking, onDone, onError }) {
  const button = useRef();
  const [busy, setBusy] = useState(false);
  const [keyProblem, setKeyProblem] = useState();

  async function generate() {
    setBusy(true);
    onWorking(true);
    try {
      onDone(await api('POST', `/manage/questions/${question.id}/generate`, { version: question.version }));
    } catch (problem) {
      if (isKeyProblem(problem)) setKeyProblem(problem);
      else onError(problem);
    } finally {
      setBusy(false);
      onWorking(false);
    }
  }

  function closeDialog() {
    setKeyProblem(null);
    button.current.focus();
  }

  if (!question.canGenerateAgain) return null;
  return (
    <>
      <button ref={button} type="button" className="btn btn-outline-primary btn-sm" disabled={disabled} onClick={generate}>
        {busy ? 'Generating…' : 'Generate answer again'}
      </button>
      {keyProblem && <KeyDialog problem={keyProblem} onClose={closeDialog} />}
    </>
  );
}
