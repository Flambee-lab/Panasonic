const names = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

export function sortCameras(cameras, { field = "name", direction = "asc" } = {}) {
  const sign = direction === "desc" ? -1 : 1;
  return [...cameras].sort((a, b) => {
    if (field === "modified") {
      const left = Date.parse(a.modifiedAt);
      const right = Date.parse(b.modifiedAt);
      // Cameras without a modification date stay last in either direction.
      if (Number.isNaN(left) !== Number.isNaN(right)) return Number.isNaN(left) ? 1 : -1;
      if (Number.isFinite(left) && left !== right) return (left - right) * sign;
    }
    const byName = names.compare(a.name, b.name);
    return (field === "modified" ? byName : byName * sign) || names.compare(a.id, b.id);
  });
}
