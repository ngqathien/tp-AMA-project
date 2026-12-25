export function AlertTags({ question }) {
  return (
    <>
      {question.sensitiveAlert && <span className="badge text-bg-danger me-1">Sensitive Data Warning</span>}
      {question.injectionAlert && <span className="badge text-bg-warning me-1">Prompt Injection Warning</span>}
    </>
  );
}
