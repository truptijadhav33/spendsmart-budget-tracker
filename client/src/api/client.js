const REQUEST_TIMEOUT_MS = 15000;

export async function request(path, options = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    let response;

    try {
      response = await fetch(path, { ...options, signal: controller.signal });
    } catch (error) {
      if (error?.name === 'AbortError') {
        throw new Error('The request timed out. Please try again.');
      }

      throw new Error('Could not reach the server. Check that the API is running.');
    }

    if (response.status === 204) {
      return null;
    }

    let data = null;
    let parseError = null;

    try {
      data = await response.json();
    } catch (error) {
      if (error?.name === 'AbortError') {
        throw new Error('The request timed out. Please try again.');
      }
      parseError = error;
    }

    if (!response.ok) {
      const error = new Error(data?.message || 'Something went wrong. Please try again.');
      error.status = response.status;
      throw error;
    }

    if (parseError || data === null) {
      throw new Error('The server returned an unexpected response. Please try again.');
    }

    return data;
  } finally {
    clearTimeout(timeoutId);
  }
}

export function jsonOptions(method, body) {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}
