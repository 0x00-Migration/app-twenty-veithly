// These are changes to AGPL community files. Commercial source is excluded,
// never copied into a patch or turned into a license-bypassing implementation.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

export function patchCommunity(root) {
  const files = [];
  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) files.push(path);
    }
  }
  walk(root);
  const excluded = files.filter(path => /\.(?:tsx?|jsx?)$/.test(path) &&
    readFileSync(path, 'utf8').includes('@license Enterprise'));
  assert.equal(excluded.length, 55, 'Unexpected enterprise boundary; re-audit the locked source.');
  for (const file of excluded) rmSync(file);
  writeFileSync(join(root, 'DOPAME-EXCLUDED.txt'), excluded.map(p => relative(root, p)).sort().join('\n') + '\n');

  const server = 'packages/twenty-server/src/';
  const front = 'packages/twenty-front/src/';
  function edit(file, fn) {
    const path = join(root, file);
    const before = readFileSync(path, 'utf8');
    const after = fn(before);
    assert.notEqual(after, before, `Patch did not apply: ${file}`);
    writeFileSync(path, after);
  }
  function replace(text, before, after) {
    assert.ok(text.includes(before), `Missing patch context: ${before.slice(0, 120)}`);
    return text.replace(before, after);
  }
  const stripLines = (text, names) => text.split('\n').filter(line =>
    !names.some(name => new RegExp(`\\b${name}\\b`).test(line))).join('\n');
  for (const file of ['database/typeorm/typeorm.service.ts', 'engine/core-modules/core-engine.module.ts',
    'engine/core-modules/auth/auth.module.ts', 'engine/core-modules/auth/token/token.module.ts']) {
    edit(server + file, s => stripLines(s, ['WorkspaceSSOIdentityProvider', 'WorkspaceSSOModule',
      'SSOAuthController', 'SamlAuthStrategy']));
  }
  edit(server + 'engine/core-modules/workspace/workspace.entity.ts', s => {
    s = stripLines(s, ['WorkspaceSSOIdentityProvider']);
    s = replace(s, '  @OneToMany(\n    (workspaceSSOIdentityProviders) => workspaceSSOIdentityProviders.workspace,\n  )\n', '');
    return s;
  });
  edit(server + 'engine/core-modules/auth/services/switch-workspace.service.ts', s => {
    s = stripLines(s, ['SSOService']);
    s = replace(s, "relations: ['workspaceUsers', 'workspaceSSOIdentityProviders']", "relations: ['workspaceUsers']");
    return replace(s, s.match(/    if \(workspace\.workspaceSSOIdentityProviders\.length > 0\) \{[\s\S]*?\n    \}\n/)[0], '');
  });
  edit(server + 'engine/core-modules/auth/dto/generateJWT.output.ts', s => {
    s = stripLines(s, ['FindAvailableSSOIDPOutput']);
    s = replace(s, s.match(/@ObjectType\(\)\nexport class GenerateJWTOutputWithSSOAUTH[\s\S]*?\n\}\n/)[0], '');
    s = replace(s, '[GenerateJWTOutputWithAuthTokens, GenerateJWTOutputWithSSOAUTH]', '[GenerateJWTOutputWithAuthTokens]');
    return replace(s, s.match(/    if \(value\.reason === 'WORKSPACE_USE_SSO_AUTH'\) \{[\s\S]*?\n    \}\n/)[0], '');
  });
  edit(server + 'engine/core-modules/auth/auth.resolver.ts', s => {
    s = replace(s, '  GenerateJWTOutputWithSSOAUTH,\n', '');
    s = replace(s, 'GenerateJWTOutputWithAuthTokens | GenerateJWTOutputWithSSOAUTH', 'GenerateJWTOutputWithAuthTokens');
    return replace(s, s.match(/    if \(result\.useSSOAuth\) \{[\s\S]*?\n    \}\n/)[0], '');
  });

  edit(front + 'pages/auth/SignInUp.tsx', s => {
    s = stripLines(s, ['IconLockCustom']);
    s = replace(s, "import { SSOWorkspaceSelection } from './SSOWorkspaceSelection';\n", '');
    s = replace(s, s.match(/    if \(signInUpStep === SignInUpStep.SSOWorkspaceSelection\) \{[\s\S]*?\n    \}\n/)[0], '');
    s = replace(s, s.match(/      <AnimatedEaseIn>[\s\S]*?<\/AnimatedEaseIn>/)[0], '      <AnimatedEaseIn><Logo /></AnimatedEaseIn>');
    return replace(s, s.match(/      \{signInUpStep === SignInUpStep.SSOWorkspaceSelection \? \([\s\S]*?      \)\}/)[0], '      <SignInUpForm />');
  });
  edit(front + 'modules/auth/sign-in-up/hooks/useSignInUp.tsx', s => {
    s = replace(s, "import { useSSO } from '@/auth/sign-in-up/hooks/useSSO';\n", '');
    s = replace(s, "import { availableSSOIdentityProvidersState } from '@/auth/states/availableWorkspacesForSSO';\n", '');
    s = replace(s, 'useRecoilState, useSetRecoilState', 'useRecoilState');
    s = replace(s, "import { isDefined } from '~/utils/isDefined';\n", '');
    s = replace(s, s.match(/  const \{ redirectToSSOLoginPage[\s\S]*?availableSSOIdentityProvidersState,\n  \);\n/)[0], '');
    return replace(s, s.match(/  const submitSSOEmail = async \(email: string\) => \{[\s\S]*?\n  \};/)[0],
      "  const submitSSOEmail = async () => {\n    enqueueSnackBar('Enterprise SSO is not included in this community package.', {\n      variant: SnackBarVariant.Error,\n    });\n  };");
  });
  edit(front + 'modules/ui/navigation/navigation-drawer/hooks/useWorkspaceSwitching.ts', s => {
    s = replace(s, "import { useSSO } from '@/auth/sign-in-up/hooks/useSSO';\n", '');
    s = replace(s, "import { useAuth } from '@/auth/hooks/useAuth';\n", '');
    s = replace(s, "import { availableSSOIdentityProvidersState } from '@/auth/states/availableWorkspacesForSSO';\n", '');
    s = replace(s, "import {\n  SignInUpStep,\n  signInUpStepState,\n} from '@/auth/states/signInUpStepState';\n", '');
    s = replace(s, '  const { redirectToSSOLoginPage } = useSSO();\n', '');
    s = replace(s, '  const setAvailableWorkspacesForSSOState = useSetRecoilState(\n    availableSSOIdentityProvidersState,\n  );\n', '');
    s = replace(s, '  const setSignInUpStep = useSetRecoilState(signInUpStepState);\n', '');
    s = replace(s, '  const { signOut } = useAuth();\n', '');
    return replace(s, s.match(/    if \(\n      jwt.data.generateJWT.reason === 'WORKSPACE_USE_SSO_AUTH'[\s\S]*?\n    \}\n/)[0], '');
  });
  edit(front + 'pages/settings/security/SettingsSecurity.tsx', s => {
    s = replace(s, 'H2Title, Section, IconLock, Tag', 'H2Title, Section');
    s = replace(s, "import { SettingsSSOIdentitiesProvidersListCard } from '@/settings/security/components/SettingsSSOIdentitiesProvidersListCard';\n", '');
    return replace(s, s.match(/        <Section>[\s\S]*?<\/Section>\n/)[0], '');
  });
  edit(front + 'modules/app/components/SettingsRoutes.tsx', s => {
    s = replace(s, s.match(/const SettingsSecuritySSOIdentifyProvider = lazy\([\s\S]*?\n\);\n/)[0], '');
    s = replace(s, '  isSSOEnabled,\n', '');
    return replace(s, s.match(/      \{isSSOEnabled && \([\s\S]*?\n      \)\}/)[0],
      '      <Route path={SettingsPath.Security} element={<SettingsSecurity />} />');
  });
  // Removing a server union member also requires removing the client's fragment;
  // otherwise GraphQL rejects the whole workspace-switch mutation before execution.
  for (const file of ['modules/auth/graphql/mutations/generateJWT.ts', 'generated/graphql.tsx']) {
    edit(front + file, s => {
      const block = s.match(/([ ]+)\.\.\. on GenerateJWTOutputWithSSOAUTH \{\n[\s\S]*?\n\1\}/);
      assert.ok(block, `Missing SSO GraphQL fragment in ${file}`);
      s = replace(s, block[0], '');
      if (file === 'generated/graphql.tsx') {
        s = replace(s, '${AuthTokensFragmentFragmentDoc}\n${AvailableSsoIdentityProvidersFragmentFragmentDoc}`', '${AuthTokensFragmentFragmentDoc}`');
      }
      return s;
    });
  }
}
