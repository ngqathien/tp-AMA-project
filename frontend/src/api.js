/** Calls the API with JSON, or with a file in a FormData. Throws `{code, message}` when the request does not succeed. */
export async function api(method, path, body) {
  const isForm = body instanceof FormData;
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined, // The browser sets it for a file.
      body: isForm ? body : body && JSON.stringify(body),
    });
  } catch {
    throw { code: 'offline', message: 'The application is not responding. Check that it is running, then try again.' };
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (response.ok) return data;
  throw data?.error ?? { code: 'internal', message: 'Something went wrong. Please try again.' };
}
