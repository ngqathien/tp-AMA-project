import { useEffect, useRef } from 'react';

const TITLES = { key_missing: 'Add an AI key', key_unknown: 'Choose an AI provider', key_rejected: 'The AI key was not accepted' };
const PROVIDERS = [
  ['Claude (paid)', 'AI_PROVIDER=claude\nANTHROPIC_API_KEY=your-key'],
  ['FreeLLMAPI (free, with limits)', 'AI_PROVIDER=freellmapi\nFREELLMAPI_KEY=your-key'],
];
export const isKeyProblem = (error) => error.code in TITLES;

export function KeyDialog({ problem, onClose }) {
  const dialog = useRef();

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  return (
    <dialog ref={dialog} className="key-dialog border rounded p-4" aria-labelledby="key-dialog-title" onClose={onClose}>
      <h2 id="key-dialog-title" className="h5">{TITLES[problem.code]}</h2>
      <p>{problem.message.split('`').map((part, index) => (index % 2 ? <code key={index}>{part}</code> : part))}</p>
      {problem.code !== 'key_rejected' && (
        <>
          {PROVIDERS.map(([name, lines]) => (
            <div key={name}>
              <h3 className="h6">{name}</h3>
              <pre className="bg-body-tertiary border rounded p-2">{lines}</pre>
            </div>
          ))}
          <p>You do not need to restart. Until then, every question waits for a manager.</p>
        </>
      )}
      <button type="button" className="btn btn-primary" onClick={() => dialog.current.close()}>Close</button>
    </dialog>
  );
}
