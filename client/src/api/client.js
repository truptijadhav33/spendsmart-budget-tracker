export async function request(path, options = {}) {
  let response;

  try {
    response = await fetch(path, options);
  } catch {
    throw new Error('Could not reach the server. Check that the API is running.');
  }

  if (response.status === 204) {
    return null;
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Use the fallback message below when the response has no JSON body.
  }

  if (!response.ok) {
    const error = new Error(data?.message || 'Something went wrong. Please try again.');
    error.status = response.status;
    throw error;
  }

  return data;
}

export function jsonOptions(method, body) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}
