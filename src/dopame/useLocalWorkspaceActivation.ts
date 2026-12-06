import { gql, useApolloClient } from '@apollo/client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRecoilValue } from 'recoil';
import { currentWorkspaceState } from '@/auth/states/currentWorkspaceState';
import { useActivateWorkspaceMutation } from '~/generated/graphql';
import { completeWorkspaceActivation } from './workspace-activation.mjs';

const CONFIRM_WORKSPACE = gql`
  query DopameConfirmWorkspaceActivation {
    currentWorkspace { id displayName activationStatus }
  }
`;
type Attempt = { id: string; name: string };
type Progress = { phase: string; seconds: number };

export const useLocalWorkspaceActivation = () => {
  const client = useApolloClient();
  const currentWorkspace = useRecoilValue(currentWorkspaceState);
  const [mutate] = useActivateWorkspaceMutation();
  const attempt = useRef<Attempt | null>(null);
  const controller = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [activationError, setActivationError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [activationStarted, setActivationStarted] = useState(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; controller.current?.abort(); };
  }, []);

  const confirm = useCallback(async (verifyOnly: boolean) => {
    const expected = attempt.current;
    if (!expected || controller.current) throw new Error('A workspace check is already running or no activation was submitted.');
    const abort = new AbortController();
    controller.current = abort;
    setChecking(true); setActivationError(null);
    try {
      const result = await completeWorkspaceActivation({
        workspaceId: expected.id, displayName: expected.name, verifyOnly, signal: abort.signal,
        onProgress: (value: Progress) => { if (mounted.current) setProgress(value); },
        activate: (signal: AbortSignal) => mutate({
          variables: { input: { displayName: expected.name } },
          context: { headers: { 'x-dopame-workspace-id': expected.id, 'x-dopame-long-operation': 'workspace-activation' }, fetchOptions: { signal } },
        }),
        readWorkspace: async (signal: AbortSignal) => {
          const response = await client.query({ query: CONFIRM_WORKSPACE, fetchPolicy: 'network-only',
            context: { headers: { 'x-dopame-workspace-id': expected.id }, fetchOptions: { signal } } });
          if (response.errors?.length) throw Object.assign(new Error('The existing workspace could not be verified.'), { graphQLErrors: response.errors });
          return response.data?.currentWorkspace;
        },
      });
      return { data: { activateWorkspace: result.workspace }, errors: undefined };
    } catch (error) {
      if (mounted.current) setActivationError(error instanceof Error ? error.message : 'Workspace activation could not be confirmed. No write was repeated.');
      throw error;
    } finally {
      controller.current = null;
      if (mounted.current) setChecking(false);
    }
  }, [client, mutate]);

  const activateWorkspace = useCallback(async ({ variables }: { variables: { input: { displayName: string } } }) => {
    if (attempt.current) throw new Error('Activation was already submitted. Use Check existing workspace; do not create another one.');
    if (!currentWorkspace?.id) throw new Error('Sign in to a workspace before activation.');
    attempt.current = { id: currentWorkspace.id, name: variables.input.displayName };
    setActivationStarted(true);
    return confirm(false);
  }, [currentWorkspace?.id, confirm]);
  const checkExistingWorkspace = useCallback(() => confirm(true), [confirm]);
  return { activateWorkspace, checkExistingWorkspace, progress, activationError, checking, activationStarted };
};
