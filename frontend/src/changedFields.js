// The fields of after that are not the same in before. An edit form sends
// only these: what someone else changed at the same time stays.
export function changedFields(before, after) {
  return Object.fromEntries(Object.entries(after).filter(([name, value]) => value !== before[name]))
}
