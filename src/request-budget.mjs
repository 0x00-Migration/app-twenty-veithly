// The private proxy stays bounded. Only explicitly labelled workspace
// initialization gets the longer budget; this header grants no authority.
export const NORMAL_REQUEST_MS = 120000;
export const WORKSPACE_REQUEST_MS = 300000;
export function localRequestBudget({ method, url, headers = {} }) {
  return method === 'POST' && url?.split('?')[0] === '/graphql' &&
    headers['x-dopame-long-operation'] === 'workspace-activation'
    ? WORKSPACE_REQUEST_MS : NORMAL_REQUEST_MS;
}
