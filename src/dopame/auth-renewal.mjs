// Browser-local coordination only. The server still validates every token and
// business request. No credential is persisted, logged or treated as authority.
export function canonicalRenewalUri(uri) {
  return typeof uri === 'string' ? uri.replace(/\/metadata\/?(?=[?#]|$)/, '/graphql') : uri;
}

export function validTokenPair(value) {
  return typeof value?.accessToken?.token === 'string' && value.accessToken.token.length > 0 &&
    typeof value?.refreshToken?.token === 'string' && value.refreshToken.token.length > 0;
}

export function sameTokenPair(a, b) {
  return a === b || (validTokenPair(a) && validTokenPair(b) &&
    a.accessToken.token === b.accessToken.token && a.refreshToken.token === b.refreshToken.token);
}

export function isDefinitiveRefreshFailure(error) {
  // These codes are the pinned server's explicit refresh-token refusals.
  // A disconnected socket, timeout, 5xx or malformed response is not revocation.
  const codes = new Set(['UNAUTHENTICATED', 'FORBIDDEN_EXCEPTION', 'INVALID_INPUT',
    'INVALID_DATA', 'USER_NOT_FOUND', 'WORKSPACE_NOT_FOUND']);
  return [error?.code, error?.extensions?.code,
    ...(error?.graphQLErrors ?? []).map(item => item?.extensions?.code)].some(code => codes.has(code)) ||
    error?.statusCode === 401 || error?.networkError?.statusCode === 401;
}

export function createRenewalCoordinator() {
  const endpoints = new Map();
  return function coordinate(uri, refreshToken, perform) {
    if (typeof refreshToken !== 'string' || !refreshToken) {
      return Promise.reject(Object.assign(new Error('Refresh token is not defined'), { code: 'UNAUTHENTICATED' }));
    }
    const endpoint = canonicalRenewalUri(uri);
    let active = endpoints.get(endpoint);
    if (!active) { active = new Map(); endpoints.set(endpoint, active); }
    if (active.has(refreshToken)) return active.get(refreshToken);
    if (active.size >= 32) return Promise.reject(new Error('Too many pending session renewals.'));
    const promise = Promise.resolve().then(perform).then(tokens => {
      if (!validTokenPair(tokens)) throw new Error('Token renewal returned an incomplete response.');
      return tokens;
    });
    active.set(refreshToken, promise);
    const release = () => {
      if (active.get(refreshToken) === promise) active.delete(refreshToken);
      if (active.size === 0 && endpoints.get(endpoint) === active) endpoints.delete(endpoint);
    };
    // Handle both outcomes without producing an unobserved rejected finally().
    // There is no settled-token cache: credential references leave on completion.
    promise.then(release, release);
    return promise;
  };
}

export const coordinateTokenRenewal = createRenewalCoordinator();
