// The action menu may outlive its selected record for one render during a
// route/session change. Do not mount write actions against absent metadata.
export function selectedActionMetadata(items, objectId, selectedCount) {
  if (!Number.isSafeInteger(selectedCount) || selectedCount <= 0 ||
      typeof objectId !== 'string' || !objectId || !Array.isArray(items)) return null;
  return items.find(item => item?.id === objectId) ?? null;
}
