export function countIncompleteNodeTests(output) {
  return ['cancelled', 'skipped', 'todo'].reduce((total, name) => {
    const match = output.match(new RegExp(`^ℹ ${name} (\\d+)$`, 'm'));
    if (!match) throw new Error(`Node test output is missing ${name}`);
    return total + Number(match[1]);
  }, 0);
}
