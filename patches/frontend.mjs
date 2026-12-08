import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function patchFrontend(root) {
  function edit(file, changes) {
    const path = join(root, 'packages/twenty-front/src', file);
    let text = readFileSync(path, 'utf8');
    for (const [before, after, count = 1] of changes) {
      assert.equal(text.split(before).length, count + 1, `Unexpected frontend patch context in ${file}`);
      text = text.replaceAll(before, after);
    }
    writeFileSync(path, text);
  }
  // A new draft is interactive immediately, even before an IntersectionObserver
  // reports its freshly inserted <tr>. Native table rows can have a zero box;
  // virtualizing that one pending row hides its editor indefinitely. Keep
  // virtualization for ordinary offscreen records and never create a retry.
  edit('modules/object-record/record-table/record-table-row/components/RecordTableCells.tsx', [
    ['  const { inView, isDragging } = useContext(RecordTableRowContext);',
      '  const { inView, isDragging, isPendingRow } = useContext(RecordTableRowContext);'],
    ['  const areCellsVisible = inView || isDragging;',
      '  const areCellsVisible = inView || isDragging || isPendingRow;'],
  ]);
  // A retained soft-focus cell may receive an outside-click after another cell
  // has opened. Close only its own editor, not the new pending row. Explicit
  // table submit/cancel calls omit the position and keep their original behavior.
  edit('modules/object-record/record-table/hooks/internal/useCloseCurrentTableCellInEditMode.ts', [
    ["import { useRecoilCallback } from 'recoil';",
      "import { useRecoilCallback } from 'recoil';\nimport { TableCellPosition } from '@/object-record/record-table/types/TableCellPosition';"],
    ['return async () => {', 'return async (expectedPosition?: TableCellPosition) => {'],
    ['        set(\n          isTableCellInEditModeFamilyState(currentTableCellInEditModePosition),',
      '        if (expectedPosition && (expectedPosition.row !== currentTableCellInEditModePosition.row ||\n            expectedPosition.column !== currentTableCellInEditModePosition.column)) return;\n\n        set(\n          isTableCellInEditModeFamilyState(currentTableCellInEditModePosition),'],
  ]);
  edit('modules/object-record/record-table/record-table-cell/components/RecordTableCellSoftFocusMode.tsx', [
    ['  const { columnIndex } = useContext(RecordTableCellContext);',
      '  const { columnIndex, cellPosition } = useContext(RecordTableCellContext);'],
    ['      closeCurrentTableCell();', '      closeCurrentTableCell(cellPosition);'],
  ]);
  edit('modules/ui/navigation/navigation-drawer/constants/DefaultWorkspaceLogo.ts', [
    ['https://twentyhq.github.io/placeholder-images/workspaces/twenty-logo.png', '/icons/android/android-launchericon-192-192.png'],
  ]);
  edit('utils/index.ts', [
    ['  const sanitizedDomain = sanitizeURL(domainName);\n  return sanitizedDomain\n    ? `https://favicon.twenty.com/${sanitizedDomain}`\n    : undefined;',
      '  // Company initials are local; do not disclose CRM domains to a favicon service.\n  void domainName;\n  return undefined;'],
  ]);
  edit('modules/object-metadata/utils/getAvatarUrl.ts', [
    ["    return getImageAbsoluteURI(record.avatarUrl) ?? '';",
      "    // Upstream sample portraits must not request an external host or carry local file tokens there.\n    if (record.avatarUrl?.startsWith('https://twentyhq.github.io/placeholder-images/')) return '';\n    return getImageAbsoluteURI(record.avatarUrl) ?? '';"],
  ]);
  edit('modules/object-metadata/utils/getCompanyDomainName.ts', [
    ["import { isDefined } from 'twenty-ui';", "import { isDefined } from '~/utils/isDefined';"],
  ]);
  edit('modules/object-record/cache/utils/updateRecordFromCache.ts', [
    ["import gql from 'graphql-tag';", "import { parse } from 'graphql';"],
    ['  const cacheWriteFragment = gql`', '  const cacheWriteFragment = parse(`'],
    ['      )}\n    `;', '      )}\n    `);'],
    ["import { RecordGqlNode } from '@/object-record/graphql/types/RecordGqlNode';",
      "import { RecordGqlNode } from '@/object-record/graphql/types/RecordGqlNode';\nimport { generateDepthOneRecordGqlFields } from '@/object-record/graphql/utils/generateDepthOneRecordGqlFields';"],
    ['          recordGqlFields,',
      '          recordGqlFields: recordGqlFields ?? generateDepthOneRecordGqlFields({ objectMetadataItem, record }),'],
  ]);
  edit('modules/apollo/services/apollo.factory.ts', [
    ["import { setContext } from '@apollo/client/link/context';", "import { setContext } from '@apollo/client/link/context';\nimport { getMainDefinition } from '@apollo/client/utilities';"],
    ["import { renewToken } from '@/auth/services/AuthService';", "import { renewToken } from '@/auth/services/AuthService';\nimport { sameTokenPair, isDefinitiveRefreshFailure } from '~/dopame/auth-renewal.mjs';"],
    ['  private tokenPair: AuthTokenPair | null = null;',
      '  private tokenPair: AuthTokenPair | null = null;\n  private renewedFromAccessToken: string | null = null;'],
    ['    this.tokenPair = tokenPair;\n  }',
      '    if (!sameTokenPair(this.tokenPair, tokenPair)) this.renewedFromAccessToken = null;\n    this.tokenPair = tokenPair;\n  }'],
    ['const authLink = setContext(async (_, { headers }) => {\n        return {',
      'const authLink = setContext(async (_, { headers }) => {\n        return {\n          dopameAuthPair: this.tokenPair,'],
    ['onTokenPairChange?.(tokens);',
      "if (sameTokenPair(this.tokenPair, attemptedPair)) {\n                          this.updateTokenPair(tokens);\n                          this.renewedFromAccessToken = attemptedPair?.accessToken?.token ?? null;\n                          onTokenPairChange?.(tokens);\n                        } else if (!sameTokenPair(this.tokenPair, tokens)) {\n                          throw new Error('The session changed while authentication was being renewed.');\n                        }", 2],
    ['.catch(() => {', '.catch((error) => {', 2],
    ['onUnauthenticatedError?.();',
      'if (isDefinitiveRefreshFailure(error) && sameTokenPair(this.tokenPair, attemptedPair)) {\n                        this.updateTokenPair(null);\n                        onUnauthenticatedError?.();\n                      }\n                      throw error;', 2],
    ['({ graphQLErrors, networkError, forward, operation }) => {',
      "({ graphQLErrors, networkError, forward, operation, response }) => {\n          const attemptedPair: AuthTokenPair | null = operation.getContext().dopameAuthPair ?? null;\n          // Never replay partial business results or a request already forwarded after renewal.\n          const canRenew = !operation.getContext().dopameAuthRetried && response?.data == null;"],
    ['return fromPromise(',
      'if (!canRenew) return;\n                operation.setContext({ dopameAuthRetried: true });\n                if (!sameTokenPair(this.tokenPair, attemptedPair)) {\n                  // Only this factory\'s confirmed renewal can replay an old auth refusal.\n                  // A different login must never receive an earlier account\'s operation.\n                  if (attemptedPair?.accessToken?.token === this.renewedFromAccessToken && this.tokenPair) return forward(operation);\n                  return;\n                }\n                return fromPromise(', 2],
    ['renewToken(uri, this.tokenPair)', 'renewToken(uri, attemptedPair)', 2],
    ['          retryIf: (error) => !!error,',
      "          retryIf: (error, operation) => {\n            const definition = getMainDefinition(operation.query);\n            return !!error && definition.kind === 'OperationDefinition' && definition.operation === 'query';\n          },"],
  ]);
  edit('modules/auth/services/AuthService.ts', [
    ['  ApolloLink,\n', ''],
    ["import { loggerLink } from '@/apollo/utils/loggerLink';\n", ''],
    ["const logger = loggerLink(() => 'Twenty-Refresh');\n", ''],
    ['    link: ApolloLink.from([logger, httpLink]),',
      '    // Never log refresh credentials or newly issued tokens.\n    link: httpLink,'],
    ["import { isDefined } from '~/utils/isDefined';", "import { isDefined } from '~/utils/isDefined';\nimport { canonicalRenewalUri, coordinateTokenRenewal } from '~/dopame/auth-renewal.mjs';"],
    ['  const { data, errors } = await client.mutate<', '  try {\n  const { data, errors } = await client.mutate<'],
    ['  return data;\n};', '  return data;\n  } finally { client.stop(); }\n};'],
    ["  if (!tokenPair) {\n    throw new Error('Refresh token is not defined');\n  }\n\n  const data = await renewTokenMutation(uri, tokenPair.refreshToken.token);\n\n  return data?.renewToken.tokens;",
      "  if (!tokenPair?.refreshToken?.token) {\n    throw Object.assign(new Error('Refresh token is not defined'), { code: 'UNAUTHENTICATED' });\n  }\n  return coordinateTokenRenewal(uri, tokenPair.refreshToken.token, async () => {\n    const data = await renewTokenMutation(canonicalRenewalUri(uri), tokenPair.refreshToken.token);\n    return data?.renewToken.tokens;\n  });"],
  ]);
  edit('modules/action-menu/actions/record-actions/components/RecordActionMenuEntriesSetter.tsx', [
    ["import { useObjectMetadataItemById } from '@/object-metadata/hooks/useObjectMetadataItemById';",
      "import { useRecoilValue } from 'recoil';\nimport { objectMetadataItemsState } from '@/object-metadata/states/objectMetadataItemsState';\nimport { selectedActionMetadata } from '~/dopame/action-metadata.mjs';"],
    ["  const { objectMetadataItem } = useObjectMetadataItemById({\n    objectId: contextStoreCurrentObjectMetadataId ?? '',\n  });\n\n  if (!objectMetadataItem) {\n    throw new Error(\n      `Object metadata item not found for id ${contextStoreCurrentObjectMetadataId}`,\n    );\n  }\n\n  if (!contextStoreNumberOfSelectedRecords) {",
      "  const objectMetadataItems = useRecoilValue(objectMetadataItemsState);\n  const objectMetadataItem = selectedActionMetadata(objectMetadataItems,\n    contextStoreCurrentObjectMetadataId, contextStoreNumberOfSelectedRecords);\n\n  // A stale selection during route/session transition must not mount write actions.\n  if (!objectMetadataItem) {"],
  ]);
  edit('modules/client-config/components/ClientConfigProviderEffect.tsx', [
    ['  const { data, loading } = useGetClientConfigQuery({', '  const { data, loading, error, refetch } = useGetClientConfigQuery({'],
    ['  return <></>;',
      '  return error ? (\n    <main role="alert" style={{ padding: 32, fontFamily: "system-ui" }}>\n      <h1>Twenty could not load local configuration</h1>\n      <p>Your saved data has not been deleted. Retry the local connection.</p>\n      <button onClick={() => { void refetch().catch(() => {}); }}>Retry connection</button>\n    </main>\n  ) : <></>;'],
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
    ["import { useCallback } from 'react';", "import { useCallback } from 'react';\nimport { useLocalWorkspaceActivation } from '~/dopame/useLocalWorkspaceActivation';"],
    ['  useActivateWorkspaceMutation,\n', ''],
    ['  const [activateWorkspace] = useActivateWorkspaceMutation();',
      '  const { activateWorkspace, checkExistingWorkspace, progress: activationProgress, activationError, checking: activationChecking, activationStarted } = useLocalWorkspaceActivation();'],
    ['                autoFocus\n', '                autoFocus\n                disabled={activationStarted}\n'],
    ['          disabled={!isValid || isSubmitting}', '          disabled={!isValid || isSubmitting || activationStarted}'],
    ['      </StyledButtonContainer>',
      `      </StyledButtonContainer>
      {activationProgress && (
        <p role="status" aria-live="polite" style={{ maxWidth: 400, textAlign: 'center' }}>
          {activationProgress.phase === 'confirmed' ? 'Workspace verified. Opening your profile…' :
            \`Preparing and verifying your local workspace (\${activationProgress.seconds} seconds). Keep this window open. No creation request is automatically repeated.\`}
        </p>
      )}
      {activationError && (
        <div role="alert" style={{ maxWidth: 400, textAlign: 'center' }}>
          <p>{activationError}</p>
          <p>Your existing data is preserved. This button only checks the existing workspace.</p>
          <button type="button" disabled={activationChecking} onClick={() => {
            void checkExistingWorkspace().then(async () => {
              setIsCurrentUserLoaded(false);
              await apolloMetadataClient?.refetchQueries({ include: [FIND_MANY_OBJECT_METADATA_ITEMS] });
            }).catch((error) => enqueueSnackBar(error?.message ?? 'Workspace check failed.', { variant: SnackBarVariant.Error }));
          }}>Check existing workspace</button>
        </div>
      )}`],
  ]);
  edit('modules/ui/layout/modal/components/Modal.tsx', [
    ['export type ModalProps = React.PropsWithChildren & {\n', 'export type ModalProps = React.PropsWithChildren & {\n  ariaLabel?: string;\n'],
    ["  modalVariant = 'primary',\n", "  modalVariant = 'primary',\n  ariaLabel,\n"],
    ['        ref={modalRef}\n', '        ref={modalRef}\n        role="dialog"\n        aria-modal="true"\n        aria-label={ariaLabel}\n'],
  ]);
  edit('modules/auth/components/AuthModal.tsx', [
    ['<Modal padding={\'none\'} modalVariant="primary">', '<Modal padding={\'none\'} modalVariant="primary" ariaLabel="Twenty account setup">'],
  ]);
  edit('modules/object-record/record-show/record-detail-section/components/RecordDetailRelationSection.tsx', [
    ["import { useIsMobile } from '@/ui/utilities/responsive/hooks/useIsMobile';\n", ''],
    ['  const isMobile = useIsMobile();\n', ''],
    ['const { closeDropdown, isDropdownOpen, dropdownPlacement } =', 'const { closeDropdown, dropdownPlacement } ='],
    ['hideRightAdornmentOnMouseLeave={!isDropdownOpen && !isMobile}', 'hideRightAdornmentOnMouseLeave={false}'],
    ['                    className="displayOnHover"',
      '                    aria-label={`${isToOneObject ? "Edit" : "Add"} ${fieldDefinition.label}` }'],
  ]);
  edit('modules/object-record/record-board/record-board-column/components/RecordBoardColumnCardsContainer.tsx', [
    ['      ref={droppableProvided?.innerRef}',
      '      ref={droppableProvided?.innerRef}\n      role="region"\n      aria-label={`${columnDefinition.title} stage`}'],
  ]);
  edit('modules/object-record/record-table/record-table-cell/components/RecordTableCellBaseContainer.tsx', [
    ["import { BORDER_COMMON, ThemeContext } from 'twenty-ui';",
      "import { BORDER_COMMON, ThemeContext, LightIconButton, IconArrowUpRight } from 'twenty-ui';\nimport { useNavigate } from 'react-router-dom';\nimport { useIsFieldEmpty } from '@/object-record/record-field/hooks/useIsFieldEmpty';\nimport { RecordIndexRootPropsContext } from '@/object-record/record-index/contexts/RecordIndexRootPropsContext';"],
    ['  const { setIsFocused } = useFieldFocus();',
      '  const navigate = useNavigate();\n  const isEmpty = useIsFieldEmpty();\n  const { indexIdentifierUrl } = useContext(RecordIndexRootPropsContext);\n  const { setIsFocused } = useFieldFocus();'],
    ['        {children}\n',
      '        {children}\n        {cellPosition.column === 0 && !isEmpty && indexIdentifierUrl && (\n          <span data-select-disable onMouseDown={(event) => event.stopPropagation()} style={{ display: "flex", flexShrink: 0 }}>\n            <LightIconButton Icon={IconArrowUpRight} aria-label="Open record" title="Open record"\n              onClick={(event) => {\n                event.preventDefault();\n                event.stopPropagation();\n                navigate(indexIdentifierUrl(recordId));\n              }} />\n          </span>\n        )}\n'],
  ]);
  edit('modules/object-record/record-table/record-table-cell/components/RecordTableCellSoftFocusMode.tsx', [
    ['    (!isFirstColumn || !isEmpty) &&',
      '    // The first-column open button lives in the stable base container.\n    !isFirstColumn &&'],
  ]);
  edit('modules/object-record/record-inline-cell/components/RecordInlineCellContainer.tsx', [
    ['    <StyledInlineCellBaseContainer\n', '    <StyledInlineCellBaseContainer\n      role="group"\n      aria-label={label}\n'],
  ]);
  edit('modules/settings/data-model/fields/forms/components/SettingsDataModelFieldIconLabelForm.tsx', [
    ['            placeholder="Employees"', '            placeholder="Field name"\n            aria-label="Field name"'],
  ]);
  edit('modules/spreadsheet-import/components/ModalWrapper.tsx', [
    ['        <StyledModal size="large">', '        <StyledModal size="large" ariaLabel="Import records">'],
  ]);
  edit('modules/app/components/AppRouterProviders.tsx', [
    ["import { ApolloProvider } from '@/apollo/components/ApolloProvider';", "import { ApolloProvider } from '@/apollo/components/ApolloProvider';\nimport { DopameTools } from '~/dopame/DopameTools';"],
    ['                              <Outlet />', '                              <Outlet />\n                              <DopameTools />'],
  ]);
  edit('modules/spreadsheet-import/steps/components/UploadStep/components/DropZone.tsx', [
    ["import * as XLSX from 'xlsx-ugnis';", "import type * as XLSX from 'xlsx-ugnis';\nimport { readWorkbook } from '~/dopame/read-workbook.mjs';"],
    ['      const arrayBuffer = await readFileAsync(file);', '      try {\n      const arrayBuffer = await readFileAsync(file);'],
    ['const workbook = XLSX.read(arrayBuffer, {', 'const workbook = readWorkbook(arrayBuffer, {'],
    ['      setLoading(false);\n      onContinue(workbook, file);',
      "      onContinue(workbook, file);\n      } catch (error) {\n        enqueueSnackBar(error instanceof Error ? error.message : 'Could not read this file', {\n          title: 'Import file could not be read', variant: SnackBarVariant.Error,\n        });\n      } finally { setLoading(false); }"],
  ]);
  edit('modules/object-record/utils/prefillRecord.ts', [
    ["import { generateDefaultFieldValue } from '@/object-record/utils/generateDefaultFieldValue';", "import { generateDefaultFieldValue } from '@/object-record/utils/generateDefaultFieldValue';\nimport { generateEmptyFieldValue } from '@/object-record/utils/generateEmptyFieldValue';"],
    ['        return [\n          fieldMetadataItem.name,',
      "        const defaultValue = generateDefaultFieldValue(fieldMetadataItem);\n        const composite = ['ACTOR','ADDRESS','CURRENCY','FULL_NAME','LINKS','EMAILS','PHONES'].includes(fieldMetadataItem.type);\n        const completeInput = composite && defaultValue && inputValue &&\n          typeof defaultValue === 'object' && typeof inputValue === 'object' && !Array.isArray(inputValue)\n          ? { ...(generateEmptyFieldValue(fieldMetadataItem) as object), ...defaultValue, ...inputValue } : inputValue;\n\n        return [\n          fieldMetadataItem.name,"],
    ['            ? generateDefaultFieldValue(fieldMetadataItem)\n            : inputValue,', '            ? defaultValue\n            : completeInput,'],
  ]);
}
