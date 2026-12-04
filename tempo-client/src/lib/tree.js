// Compare two tree items: highlighted first, then sortOrder (default 999), then code
function compareNodes(a, b) {
  if (Boolean(a.isHighlighted) !== Boolean(b.isHighlighted)) {
    return a.isHighlighted ? -1 : 1;
  }
  const orderA = a.sortOrder ?? 999;
  const orderB = b.sortOrder ?? 999;
  if (orderA !== orderB) return orderA - orderB;
  return (a.code || "").localeCompare(b.code || "");
}

// Flatten a list of {id, parentId} items into tree order with `depth`, `hasChildren`, and `isLeaf`
export function buildTreeList(items = []) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const childrenMap = new Map();
  const roots = [];

  for (const item of items) {
    if (item.parentId && byId.has(item.parentId)) {
      const list = childrenMap.get(item.parentId) || [];
      list.push(item);
      childrenMap.set(item.parentId, list);
    } else {
      roots.push(item);
    }
  }

  roots.sort(compareNodes);
  for (const list of childrenMap.values()) {
    list.sort(compareNodes);
  }

  const result = [];
  const visited = new Set();

  function walk(node, depth) {
    if (visited.has(node.id)) return;
    visited.add(node.id);

    const children = childrenMap.get(node.id) || [];
    const subCount =
      node._count?.subProducts ??
      node._count?.subCourses ??
      node._count?.subZones ??
      0;
    const hasChildren = children.length > 0 || subCount > 0;

    result.push({
      ...node,
      depth,
      hasChildren,
      isLeaf: !hasChildren,
    });

    for (const child of children) {
      walk(child, depth + 1);
    }
  }

  for (const root of roots) {
    walk(root, 0);
  }

  return result;
}

// Helper: Determine if a Product node is a Category/Group header
export function isProductGroup(product) {
  if (!product) return false;
  if (product.isGroup === true) return true;
  if (product.hasChildren || (product._count?.subProducts ?? 0) > 0) {
    return true;
  }
  return false;
}

// Helper: Determine if a Course node is a Category/Group header
export function isCourseGroup(course) {
  if (!course) return false;
  if (course.isGroup === true) return true;
  if (course.hasChildren || (course._count?.subCourses ?? 0) > 0) {
    return true;
  }
  return false;
}

// Helper: Determine if a Zone node is a Main/Sub-Zone Group header
export function isZoneGroup(zone) {
  if (!zone) return false;
  if (zone.isGroup === true) return true;
  if (zone.hasChildren || (zone._count?.subZones ?? 0) > 0) {
    return true;
  }
  return false;
}

// Get a set containing `targetId` and all of its descendants (children, grandchildren, etc.)
export function getDescendantId(items = [], targetId) {
  const excluded = new Set();
  if (!targetId) return excluded;

  excluded.add(targetId);
  let added = true;
  while (added) {
    added = false;
    for (const item of items) {
      if (
        item.parentId &&
        excluded.has(item.parentId) &&
        !excluded.has(item.id)
      ) {
        excluded.add(item.id);
        added = true;
      }
    }
  }
  return excluded;
}
