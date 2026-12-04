import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function patchFrontend(root) {
  function edit(file, changes) {
    const path = join(root, 'packages/twenty-front/src', file);
    let text = readFileSync(path, 'utf8');
    for (const [before, after] of changes) {
      assert.equal(text.split(before).length, 2, `Unexpected frontend patch context in ${file}`);
      text = text.replace(before, after);
    }
    writeFileSync(path, text);
  }
  edit('modules/ui/navigation/navigation-drawer/constants/DefaultWorkspaceLogo.ts', [
    ['https://twentyhq.github.io/placeholder-images/workspaces/twenty-logo.png', '/icons/android/android-launchericon-192-192.png'],
  ]);
  // A decorative fake CRM behind authentication contributes hundreds of bogus
  // interactive controls to the native semantic tree. Keep only the real form.
  edit('modules/ui/layout/page/components/DefaultLayout.tsx', [
    ["import { SignInBackgroundMockPage } from '@/sign-in-background-mock/components/SignInBackgroundMockPage';\n", ''],
    ['          <StyledAppNavigationDrawer />', '          {!showAuthModal && <StyledAppNavigationDrawer />}'],
    ['                <SignInBackgroundMockPage />\n', ''],
    ['{isMobile && <MobileNavigationBar />}', '{isMobile && !showAuthModal && <MobileNavigationBar />}'],
  ]);
  edit('modules/ui/input/components/TextInputV2.tsx', [
    ['    dataTestId,\n', "    dataTestId,\n    'aria-label': ariaLabel,\n"],
    ['          data-testid={dataTestId}\n', '          data-testid={dataTestId}\n          aria-label={ariaLabel}\n'],
  ]);
  edit('pages/onboarding/CreateWorkspace.tsx', [
    ['                placeholder="Apple"', '                placeholder="Apple"\n                aria-label="Workspace name"'],
  ]);
  edit('modules/ui/layout/modal/components/Modal.tsx', [
    ['export type ModalProps = React.PropsWithChildren & {\n', 'export type ModalProps = React.PropsWithChildren & {\n  ariaLabel?: string;\n'],
    ["  modalVariant = 'primary',\n", "  modalVariant = 'primary',\n  ariaLabel,\n"],
    ['        ref={modalRef}\n', '        ref={modalRef}\n        role="dialog"\n        aria-modal="true"\n        aria-label={ariaLabel}\n'],
  ]);
  edit('modules/auth/components/AuthModal.tsx', [
    ['<Modal padding={\'none\'} modalVariant="primary">', '<Modal padding={\'none\'} modalVariant="primary" ariaLabel="Twenty account setup">'],
  ]);
}
